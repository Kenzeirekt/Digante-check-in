import {useCallback, useEffect, useState} from 'react';
import {Download, Eye, FileSpreadsheet, Image as ImageIcon, LogOut, RefreshCw, Save, Trash2, X} from 'lucide-react';
import * as XLSX from 'xlsx-js-style';
import {supabase} from '../lib/supabase';

type CheckIn = {
  id: string; room_number: string; guest_name: string; phone_number: string;
  email: string | null; facebook: string | null; adults: number; children: number;
  guest_type: string; checkin_date: string; checkout_date: string;
  identity_proof_path: string | null; address_proof_path: string | null; created_at: string;
};
type ProofKind = 'identity' | 'address';
type CheckInEditDraft = {guest_name:string;phone_number:string;email:string;facebook:string;adults:number;children:number;guest_type:'Family'|'Friend';checkin_date:string;checkout_date:string};
function localToday():string{const now=new Date();return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;}
type RoomRow = {id:string;room_number:string;default_adults:number;default_children:number;total_capacity:number|null;fixed_cots:number;possible_extra_beds:number;is_active:boolean};

function objectPath(path: string | null): string | null {
  if (!path) return null;
  const prefix = 'guest-documents/';
  return path.startsWith(prefix) ? path.slice(prefix.length) : null;
}
async function signedUrl(path: string | null): Promise<string> {
  const key = objectPath(path);
  if (!supabase || !key) return '';
  const {data, error} = await supabase.storage.from('guest-documents').createSignedUrl(key, 86400);
  if (error) throw error;
  return data.signedUrl;
}
function excelDate(value: string): number | string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const [year, month, day] = value.split('-').map(Number);
  return (Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / 86400000;
}

export function AdminPanel({email,role,onLogout,onNewCheckIn}: {email:string;role:'staff'|'admin'|'owner';onLogout:()=>void;onNewCheckIn:()=>void}) {
  const [records, setRecords] = useState<CheckIn[]>([]);
  const [activeSection,setActiveSection]=useState<'rooms'|'checkins'|'accounts'>((role==='admin'||role==='owner')?'rooms':'checkins');
  const [rooms,setRooms]=useState<RoomRow[]>([]);
  const [roomsLoading,setRoomsLoading]=useState(false);
  const [roomsError,setRoomsError]=useState('');
  const [roomSavingId,setRoomSavingId]=useState<string|null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [image, setImage] = useState<{url: string; title: string} | null>(null);
  const [exporting, setExporting] = useState(false);
  const [roomFilter,setRoomFilter]=useState('');
  const [typeFilter,setTypeFilter]=useState('All');
  const [checkinFilter,setCheckinFilter]=useState('');
  const [globalSearch,setGlobalSearch]=useState('');
  const [editingRecord,setEditingRecord]=useState<CheckIn|null>(null);
  const [editDraft,setEditDraft]=useState<CheckInEditDraft|null>(null);
  const [savingEdit,setSavingEdit]=useState(false);
  const [checkoutFilter,setCheckoutFilter]=useState('');
  const [staffName,setStaffName]=useState('');
  const [staffUsername,setStaffUsername]=useState('');
  const [staffPassword,setStaffPassword]=useState('');
  const [staffRows,setStaffRows]=useState<{id:string;username:string;full_name:string;role:string}[]>([]);
  const [resetPasswords,setResetPasswords]=useState<Record<string,string>>({});
  const [inviting,setInviting]=useState(false);
  const [inviteMessage,setInviteMessage]=useState('');
  const [inviteError,setInviteError]=useState('');
  const [ownPassword,setOwnPassword]=useState('');
  const [ownPasswordMessage,setOwnPasswordMessage]=useState('');
  const [pendingDelete,setPendingDelete]=useState<CheckIn|null>(null);
  const [deletingId,setDeletingId]=useState<string|null>(null);
  const [pendingDeleteStaff,setPendingDeleteStaff]=useState<{id:string;username:string;full_name:string;role:string}|null>(null);
  const [deletingStaffId,setDeletingStaffId]=useState<string|null>(null);
  const filteredRecords=records.filter(r=>{
    const q=globalSearch.trim().toLowerCase();
    const matchesSearch=!q||[r.id,r.room_number,r.guest_name,r.phone_number,r.email??'',r.facebook??'',r.guest_type,r.checkin_date,r.checkout_date,new Date(r.created_at).toLocaleString('en-IN')].some(value=>String(value).toLowerCase().includes(q));
    return matchesSearch&&(!roomFilter||r.room_number.toLowerCase().includes(roomFilter.trim().toLowerCase()))&&(typeFilter==='All'||r.guest_type===typeFilter)&&(!checkinFilter||r.checkin_date===checkinFilter)&&(!checkoutFilter||r.checkout_date===checkoutFilter);
  });
  const roomsCheckingIn= new Set(filteredRecords.map(record=>record.room_number)).size;

  const loadRecords = useCallback(async () => {
    if (!supabase) return;
    setLoading(true); setError('');
    const {data, error: queryError} = await supabase.from('guest_checkins')
      .select('id, room_number, guest_name, phone_number, email, facebook, adults, children, guest_type, checkin_date, checkout_date, identity_proof_path, address_proof_path, created_at')
      .order('created_at', {ascending: false});
    if (queryError) setError(queryError.message);
    else setRecords((data ?? []) as CheckIn[]);
    setLoading(false);
  }, []);

  useEffect(() => { void loadRecords(); }, [loadRecords]);
  const loadRooms = useCallback(async () => {
    if (!supabase) return;
    setRoomsLoading(true); setRoomsError('');
    const {data,error:queryError}=await supabase.from('rooms').select('id,room_number,default_adults,default_children,total_capacity,fixed_cots,possible_extra_beds,is_active').order('room_number',{ascending:true});
    if(queryError)setRoomsError(queryError.message); else setRooms((data??[]) as RoomRow[]);
    setRoomsLoading(false);
  }, []);
  useEffect(() => { if(role==='admin'||role==='owner') {void loadRooms();void loadStaff();} }, [role,loadRooms]);
  function updateRoomDraft(id:string,field:'room_number'|'default_adults'|'default_children'|'fixed_cots'|'possible_extra_beds'|'is_active',value:string|number|boolean) {
    setRooms(current=>current.map(room=>room.id===id?{...room,[field]:value}:room));
  }
  async function saveRoom(room:RoomRow) {
    if(!supabase||role!=='admin'&&role!=='owner'||roomSavingId)return;
    const roomNumber=room.room_number.trim();
    if(!roomNumber){setRoomsError('Room number cannot be empty.');return;}
    if(!Number.isInteger(room.default_adults)||room.default_adults<0||!Number.isInteger(room.default_children)||room.default_children<0){setRoomsError('Accommodation defaults must be whole numbers of zero or more.');return;}
    if(!Number.isInteger(room.fixed_cots)||room.fixed_cots<0||!Number.isInteger(room.possible_extra_beds)||room.possible_extra_beds<0){setRoomsError('Fixed cots and possible extra beds must be whole numbers of zero or more.');return;}
    setRoomSavingId(room.id);setRoomsError('');
    const {data,error:saveError}=await supabase.from('rooms').update({room_number:roomNumber,default_adults:room.default_adults,default_children:room.default_children,fixed_cots:room.fixed_cots,possible_extra_beds:room.possible_extra_beds,is_active:room.is_active}).eq('id',room.id).select('id,room_number,default_adults,default_children,total_capacity,fixed_cots,possible_extra_beds,is_active').single();
    if(saveError)setRoomsError(saveError.message); else setRooms(current=>current.map(item=>item.id===room.id?data as RoomRow:item));
    setRoomSavingId(null);
  }

  function beginEdit(record:CheckIn){
    setEditingRecord(record);
    setEditDraft({guest_name:record.guest_name,phone_number:record.phone_number,email:record.email??'',facebook:record.facebook??'',adults:record.adults,children:record.children,guest_type:record.guest_type as 'Family'|'Friend',checkin_date:record.checkin_date,checkout_date:record.checkout_date});
    setError('');
  }
  async function saveCheckInUpdate(event:React.FormEvent){
    event.preventDefault();
    if(!supabase||!editingRecord||!editDraft||!['admin','owner'].includes(role)||savingEdit)return;
    if(!editDraft.guest_name.trim()||editDraft.guest_name.trim().length<2){setError('Guest name must contain at least 2 characters.');return;}
    if(!Number.isInteger(editDraft.adults)||!Number.isInteger(editDraft.children)||editDraft.adults<0||editDraft.children<0||editDraft.adults+editDraft.children<1){setError('Guest count must be valid and include at least one person.');return;}
    if(!editDraft.checkin_date||!editDraft.checkout_date||editDraft.checkout_date<=editDraft.checkin_date){setError('Check-out date must be later than check-in date.');return;}
    setSavingEdit(true);setError('');
    try{
      const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw new Error('Session expired. Please sign in again.');
      const response=await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/update-checkin`,{method:'POST',headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:`Bearer ${token}`},body:JSON.stringify({checkinId:editingRecord.id,...editDraft})});
      const result=await response.json();if(!response.ok||!result.success)throw new Error(result.error??'Unable to update check-in.');
      setRecords(current=>current.map(record=>record.id===editingRecord.id?{...record,...result.record}:record));
      setEditingRecord(null);setEditDraft(null);
    }catch(err){setError(err instanceof Error?err.message:'Unable to update check-in.');}
    finally{setSavingEdit(false);}
  }

  async function deleteCheckIn(record: CheckIn) {
    if (!supabase || role !== 'owner' || deletingId) return;
    setDeletingId(record.id); setError('');
    const {error: deleteError} = await supabase.from('guest_checkins').delete().eq('id', record.id);
    if (deleteError) setError(deleteError.message);
    else { setRecords(current => current.filter(item => item.id !== record.id)); setPendingDelete(null); }
    setDeletingId(null);
  }

  async function inspectProof(record: CheckIn, kind: ProofKind) {
    try {
      const path = kind === 'identity' ? record.identity_proof_path : record.address_proof_path;
      const url = await signedUrl(path);
      if (!url) throw new Error('No document was uploaded for this field.');
      setImage({url, title: `${record.guest_name} · Room ${record.room_number} · ${kind === 'identity' ? 'Identity Proof' : 'Address Proof'}`});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open document.');
    }
  }

  async function downloadProof(record: CheckIn, kind: ProofKind) {
    try {
      const path = kind === 'identity' ? record.identity_proof_path : record.address_proof_path;
      const url = await signedUrl(path);
      if (!url) throw new Error('No document was uploaded for this field.');
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `room-${record.room_number}-${kind}-proof`;
      anchor.target = '_blank'; anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download document.');
    }
  }


  async function loadStaff(){
    if(!supabase)return;
    try{
      const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)return;
      const response=await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/list-staff`,{method:'POST',headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:`Bearer ${token}`},body:'{}'});
      const result=await response.json();if(!response.ok)throw new Error(result.error??'Unable to load staff.');
      setStaffRows(result.staff??[]);
    }catch(err){setInviteError(err instanceof Error?err.message:'Unable to load staff accounts.');}
  }
  async function changeOwnPassword(event:React.FormEvent){
    event.preventDefault();if(!supabase||ownPassword.length<8)return;
    try{const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw new Error('Session expired.');
      const response=await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/account-auth`,{method:'POST',headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:`Bearer ${token}`},body:JSON.stringify({action:'change-password',password:ownPassword})});
      const result=await response.json();if(!response.ok)throw new Error(result.error??'Unable to change password.');
      setOwnPassword('');setOwnPasswordMessage('Your password has been updated.');
    }catch(err){setOwnPasswordMessage(err instanceof Error?err.message:'Unable to change password.');}
  }

  async function deleteStaffAccount(staff:{id:string;username:string;full_name:string;role:string}){
    if(!supabase||role!=='owner'||deletingStaffId)return;
    setDeletingStaffId(staff.id);setInviteError('');setInviteMessage('');
    try{
      const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw new Error('Session expired.');
      const response=await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/account-auth`,{method:'POST',headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:`Bearer ${token}`},body:JSON.stringify({action:'delete-staff',userId:staff.id})});
      const result=await response.json();if(!response.ok||!result.success)throw new Error(result.error??'Unable to delete staff account.');
      setStaffRows(current=>current.filter(item=>item.id!==staff.id));setResetPasswords(current=>{const next={...current};delete next[staff.id];return next;});
      setPendingDeleteStaff(null);setInviteMessage(`Staff account ${staff.username} has been deleted.`);
    }catch(err){setInviteError(err instanceof Error?err.message:'Unable to delete staff account.');}
    finally{setDeletingStaffId(null);}
  }

  async function resetStaffPassword(userId:string){
    if(!supabase)return;const password=resetPasswords[userId]??'';if(password.length<8){setInviteError('Use at least 8 characters for the new password.');return;}
    try{const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw new Error('Session expired.');
      const response=await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/account-auth`,{method:'POST',headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:`Bearer ${token}`},body:JSON.stringify({action:'reset-staff',userId,password})});
      const result=await response.json();if(!response.ok)throw new Error(result.error??'Unable to reset password.');
      setResetPasswords(v=>({...v,[userId]:''}));setInviteMessage(`Password reset for ${staffRows.find(s=>s.id===userId)?.username??'staff'}.`);
    }catch(err){setInviteError(err instanceof Error?err.message:'Unable to reset password.');}
  }

  async function inviteStaff(event:React.FormEvent){
    event.preventDefault();if(!supabase||!['admin','owner'].includes(role))return;
    setInviting(true);setInviteMessage('');setInviteError('');
    try{
      const {data}=await supabase.auth.getSession();
      const token=data.session?.access_token;
      if(!token)throw new Error('Your admin session has expired. Please sign in again.');
      const response=await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/account-auth`,{method:'POST',headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:`Bearer ${token}`},body:JSON.stringify({action:'create-staff',username:staffUsername.trim(),fullName:staffName.trim(),password:staffPassword})});
      const result=await response.json();
      if(!response.ok||!result.success)throw new Error(result.error??'Unable to send staff invitation.');
      setInviteMessage(`Staff account created for ${staffUsername.trim()}.`);setStaffName('');setStaffUsername('');setStaffPassword('');void loadStaff();
    }catch(err){setInviteError(err instanceof Error?err.message:'Unable to invite staff.');}
    finally{setInviting(false);}
  }

  async function exportSpreadsheet() {
    if (!supabase || exporting) return;
    setExporting(true); setError('');
    try {
      const headers = [
        'Check-in ID','Room Number','Guest Name','Phone Number','Email','Facebook',
        'Adults','Children','Guest Type','Check-in Date','Check-out Date','Submitted At',
        'Identity Proof Provided','Address Proof Provided',
      ];
      const data = filteredRecords.map(record => [
        record.id, record.room_number, record.guest_name, record.phone_number,
        record.email ?? '', record.facebook ?? '', record.adults, record.children,
        record.guest_type, excelDate(record.checkin_date), excelDate(record.checkout_date),
        new Date(record.created_at).toLocaleString('en-IN', {dateStyle:'medium',timeStyle:'short'}),
        record.identity_proof_path ? 'Yes' : 'No', record.address_proof_path ? 'Yes' : 'No',
      ]);
      const worksheet = XLSX.utils.aoa_to_sheet([headers, ...data]);
      worksheet['!cols'] = [
        {wch:38},{wch:13},{wch:25},{wch:19},{wch:30},{wch:28},
        {wch:10},{wch:10},{wch:14},{wch:16},{wch:16},{wch:24},{wch:23},{wch:23},
      ];
      worksheet['!rows'] = [{hpt:32}, ...data.map(() => ({hpt:22}))];
      worksheet['!autofilter'] = {ref: XLSX.utils.encode_range({s:{r:0,c:0},e:{r:filteredRecords.length,c:headers.length-1}})};
      worksheet['!freeze'] = {xSplit:2,ySplit:1,topLeftCell:'C2',activePane:'bottomRight',state:'frozen'};
      const headerStyle = {
        font:{bold:true,color:{rgb:'FFFFFF'},sz:11},
        fill:{fgColor:{rgb:'155E59'}},
        alignment:{horizontal:'center',vertical:'center',wrapText:true},
        border:{bottom:{style:'medium',color:{rgb:'0F766E'}}},
      };
      const bodyStyle = {
        font:{color:{rgb:'1F2937'},sz:10},
        alignment:{vertical:'center',wrapText:true},
        border:{bottom:{style:'thin',color:{rgb:'E7E5E4'}}},
      };
      for (let c=0;c<headers.length;c++) {
        const cell=worksheet[XLSX.utils.encode_cell({r:0,c})];
        if (cell) cell.s=headerStyle;
      }
      for (let r=1;r<=data.length;r++) {
        for (let c=0;c<headers.length;c++) {
          const ref=XLSX.utils.encode_cell({r,c});
          const cell=worksheet[ref];
          if (!cell) continue;
          cell.s=bodyStyle;
          if (c===9 || c===10) {
            if (typeof cell.v==='number') cell.z='dd/mm/yyyy';
            cell.s={...bodyStyle,alignment:{horizontal:'center',vertical:'center'}};
          }
          if (c===12 || c===13) {
            cell.s={...bodyStyle,font:{bold:true,color:{rgb:cell.v==='Yes'?'166534':'991B1B'}},alignment:{horizontal:'center',vertical:'center'}};
          }
        }
      }
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Guest Check-ins');
      workbook.Props = {Title:'Digante Resorts Guest Check-ins',Subject:'Guest check-in records',Author:'Digante Resorts'};
      XLSX.writeFile(workbook, `digante-guest-checkins-${new Date().toISOString().slice(0,10)}.xlsx`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Spreadsheet export failed.');
    } finally { setExporting(false); }
  }

  return (
    <section className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-6 sm:px-6 xl:px-8 sm:py-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Digante Resorts</p><h2 className="mt-1 text-2xl font-semibold">Admin Dashboard</h2><p className="mt-1 text-sm text-ink-600">Signed in · {role==='owner'?'OWNER':role==='admin'?'Administrator':'Staff'}</p></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={onNewCheckIn} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900">New guest check-in</button>
          <button onClick={() => void loadRecords()} disabled={loading} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sand-300 bg-white px-4 text-sm font-semibold hover:bg-sand-100 disabled:opacity-50"><RefreshCw className="h-4 w-4"/>Refresh</button>
          <button onClick={() => void exportSpreadsheet()} disabled={exporting || loading || filteredRecords.length === 0} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"><FileSpreadsheet className="h-4 w-4"/>{exporting ? 'Preparing…' : 'Export Excel (.xlsx)'}</button>
          <button onClick={onLogout} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sand-300 bg-white px-4 text-sm font-semibold hover:bg-sand-100"><LogOut className="h-4 w-4"/>Sign out</button>
        </div>
      </div>

      <form onSubmit={changeOwnPassword} className="mb-5 grid gap-3 rounded-2xl border border-sand-200 bg-white p-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="text-xs font-semibold text-ink-600">Change your own password<input type="password" required minLength={8} value={ownPassword} onChange={e=>setOwnPassword(e.target.value)} placeholder="New password · at least 8 characters" className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal text-ink-900"/></label>
        <button type="submit" className="min-h-10 rounded-lg border border-sand-300 px-4 text-sm font-semibold">Update my password</button>
        {ownPasswordMessage&&<p role="status" className="text-xs text-teal-800 sm:col-span-2">{ownPasswordMessage}</p>}
      </form>
      <div className="flex min-w-0 flex-col gap-5 lg:flex-row lg:items-start">
        <aside className="w-full shrink-0 rounded-2xl border border-sand-200 bg-white p-3 lg:sticky lg:top-6 lg:w-60">
          <p className="px-3 pb-2 pt-1 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-400">Dashboard navigation</p>
          <nav aria-label="Admin dashboard sections" className="flex gap-2 overflow-x-auto lg:flex-col">
            {(role==='admin'||role==='owner')&&<button type="button" onClick={()=>setActiveSection('rooms')} aria-current={activeSection==='rooms'?'page':undefined} className={`flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition-colors lg:w-full ${activeSection==='rooms'?'bg-teal-800 text-white':'text-ink-700 hover:bg-sand-100'}`}><span className="w-5 text-center">▦</span>Rooms and Availability</button>}
            <button type="button" onClick={()=>setActiveSection('checkins')} aria-current={activeSection==='checkins'?'page':undefined} className={`flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition-colors lg:w-full ${activeSection==='checkins'?'bg-teal-800 text-white':'text-ink-700 hover:bg-sand-100'}`}><span className="w-5 text-center">☷</span>Check-In details</button>
            {(role==='admin'||role==='owner')&&<button type="button" onClick={()=>setActiveSection('accounts')} aria-current={activeSection==='accounts'?'page':undefined} className={`flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition-colors lg:w-full ${activeSection==='accounts'?'bg-teal-800 text-white':'text-ink-700 hover:bg-sand-100'}`}><span className="w-5 text-center">♙</span>Account Management</button>}
          </nav>
          <div className="mt-4 hidden min-h-40 rounded-xl border border-dashed border-sand-300 bg-sand-50/70 p-3 lg:block"><p className="text-xs font-semibold text-ink-400">More sections</p></div>
        </aside>
        <main className="min-w-0 flex-1">
            {activeSection==='accounts'&&(role==='admin'||role==='owner')&&<div className="space-y-4">
      <form onSubmit={inviteStaff} className="grid grid-cols-1 items-end gap-3 rounded-2xl border border-sand-200 bg-white p-4 sm:grid-cols-2">
        <label className="text-xs font-semibold text-ink-600">Staff member name<input required minLength={2} value={staffName} onChange={e=>setStaffName(e.target.value)} placeholder="Full name" className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal text-ink-900"/></label>
        <label className="text-xs font-semibold text-ink-600">Username<input required minLength={3} value={staffUsername} onChange={e=>setStaffUsername(e.target.value)} placeholder="e.g. frontdesk01" className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal text-ink-900"/></label>
        <label className="text-xs font-semibold text-ink-600">Initial password<input required minLength={8} type="password" value={staffPassword} onChange={e=>setStaffPassword(e.target.value)} placeholder="At least 8 characters" className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal text-ink-900"/></label>
        <button type="submit" disabled={inviting} className="min-h-10 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white disabled:opacity-60">{inviting?'Creating…':'Create staff account'}</button>
        {inviteMessage&&<p role="status" className="text-sm text-teal-800 sm:col-span-2">{inviteMessage}</p>}
        {inviteError&&<p role="alert" className="text-sm text-danger-700 sm:col-span-2">{inviteError}</p>}
      </form>
      <section className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
       <div className="flex items-center justify-between border-b border-sand-200 p-4"><div><h3 className="font-semibold">Staff accounts</h3><p className="text-xs text-ink-500">Reset staff passwords here. OWNER is protected and never listed.</p></div><button onClick={()=>void loadStaff()} className="rounded-lg border border-sand-300 px-3 py-2 text-xs font-semibold">Refresh</button></div>
       {staffRows.length===0?<p className="p-5 text-sm text-ink-500">No staff accounts have been created yet.</p>:<div className="divide-y divide-sand-200">{staffRows.map(staff=><div key={staff.id} className={`grid gap-3 p-4 sm:items-end ${role==='owner'?'sm:grid-cols-[1fr_1fr_auto_auto]':'sm:grid-cols-[1fr_1fr_auto]'}`}><div><p className="font-semibold">{staff.full_name}</p><p className="text-xs text-ink-500">{staff.username} · STAFF</p></div><label className="text-xs font-semibold text-ink-600">New password<input type="password" minLength={8} value={resetPasswords[staff.id]??''} onChange={e=>setResetPasswords(v=>({...v,[staff.id]:e.target.value}))} placeholder="At least 8 characters" className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal"/></label><button onClick={()=>void resetStaffPassword(staff.id)} className="min-h-10 rounded-lg border border-sand-300 px-4 text-sm font-semibold">Reset password</button>{role==='owner'&&<button type="button" onClick={()=>setPendingDeleteStaff(staff)} disabled={deletingStaffId!==null} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-red-200 px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"><Trash2 className="h-4 w-4"/>Delete</button>}</div>)}</div>}
      </section>
      </div>}
      {activeSection==='rooms'&&(role==='admin'||role==='owner')&&<section className="mb-5 overflow-hidden rounded-2xl border border-sand-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-200 p-4"><div><h3 className="font-semibold text-ink-900">Room Inventory & Availability</h3><p className="mt-1 text-xs text-ink-500">Edit existing room records. Accommodation values are defaults, not maximum occupancy.</p></div><button onClick={()=>void loadRooms()} disabled={roomsLoading} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-sand-300 px-3 text-xs font-semibold disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5"/>{roomsLoading?'Loading…':'Refresh rooms'}</button></div>
        {roomsError&&<p role="alert" className="border-b border-danger-200 bg-danger-50 px-4 py-2 text-sm text-danger-700">{roomsError}</p>}
        {roomsLoading?<p className="p-6 text-sm text-ink-500">Loading room inventory…</p>:<div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-sand-100 text-xs uppercase tracking-wide text-ink-600"><tr><th className="px-4 py-3">Room number</th><th className="px-4 py-3">Default adults</th><th className="px-4 py-3">Default children</th><th className="px-4 py-3">Pull-out beds / fixed cots</th><th className="px-4 py-3">Possible additional beds</th><th className="px-4 py-3">Availability</th><th className="px-4 py-3">Save</th></tr></thead>
          <tbody className="divide-y divide-sand-200">{rooms.map(room=><tr key={room.id} className="hover:bg-sand-50">
            <td className="px-4 py-2"><input aria-label="Room number" value={room.room_number} onChange={e=>updateRoomDraft(room.id,'room_number',e.target.value)} className="min-h-9 w-28 rounded-lg border border-sand-300 px-2"/></td>
            <td className="px-4 py-2"><input aria-label="Default adults" type="number" min="0" step="1" value={room.default_adults} onChange={e=>updateRoomDraft(room.id,'default_adults',Number(e.target.value))} className="min-h-9 w-24 rounded-lg border border-sand-300 px-2"/></td>
            <td className="px-4 py-2"><input aria-label="Default children" type="number" min="0" step="1" value={room.default_children} onChange={e=>updateRoomDraft(room.id,'default_children',Number(e.target.value))} className="min-h-9 w-24 rounded-lg border border-sand-300 px-2"/></td>
            <td className="px-4 py-2"><input aria-label="Pull-out beds or fixed cots" type="number" min="0" step="1" value={room.fixed_cots} onChange={e=>updateRoomDraft(room.id,'fixed_cots',Number(e.target.value))} className="min-h-9 w-24 rounded-lg border border-sand-300 px-2"/></td>
            <td className="px-4 py-2"><input aria-label="Possible additional beds" type="number" min="0" step="1" value={room.possible_extra_beds} onChange={e=>updateRoomDraft(room.id,'possible_extra_beds',Number(e.target.value))} className="min-h-9 w-24 rounded-lg border border-sand-300 px-2"/></td>
            <td className="px-4 py-2"><label className="inline-flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={room.is_active} onChange={e=>updateRoomDraft(room.id,'is_active',e.target.checked)} className="h-4 w-4 accent-teal-700"/><span className={room.is_active?'text-teal-800':'text-ink-500'}>{room.is_active?'Available':'Unavailable'}</span></label></td>
            <td className="px-4 py-2"><button onClick={()=>void saveRoom(room)} disabled={roomSavingId!==null} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-teal-800 px-3 text-xs font-semibold text-white disabled:opacity-50"><Save className="h-3.5 w-3.5"/>{roomSavingId===room.id?'Saving…':'Save'}</button></td>
          </tr>)}</tbody></table></div>}
        <p className="border-t border-sand-200 px-4 py-3 text-xs text-ink-500">All rooms remain visible in guest room selection. Inactive rooms and rooms already booked for the selected dates are marked unavailable and cannot be selected. Bed counts are informational and do not automatically increase the default guest count.</p>
      </section>}
      {activeSection==='checkins'&&<>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-sand-200 bg-white p-4"><p className="text-xs text-ink-600">Check-ins shown</p><p className="mt-1 text-2xl font-semibold tabular-nums">{filteredRecords.length}</p></div>
        <div className="rounded-2xl border border-sand-200 bg-white p-4"><p className="text-xs text-ink-600">Rooms in results</p><p className="mt-1 text-2xl font-semibold tabular-nums">{roomsCheckingIn}</p></div>
        <div className="rounded-2xl border border-sand-200 bg-white p-4"><p className="text-xs text-ink-600">Adults</p><p className="mt-1 text-2xl font-semibold tabular-nums">{filteredRecords.reduce((sum, row) => sum + row.adults, 0)}</p></div>
        <div className="rounded-2xl border border-sand-200 bg-white p-4"><p className="text-xs text-ink-600">Children</p><p className="mt-1 text-2xl font-semibold tabular-nums">{filteredRecords.reduce((sum, row) => sum + row.children, 0)}</p></div>
      </div>
      {error && <div role="alert" className="mb-4 rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">{error}</div>}

      <div className="mb-4 grid grid-cols-1 gap-3 rounded-2xl border border-sand-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-ink-600 sm:col-span-2">Search all guest fields<input value={globalSearch} onChange={e=>setGlobalSearch(e.target.value)} placeholder="Name, phone, room, email, Facebook, guest type, dates…" className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal text-ink-900"/></label>
        <label className="text-xs font-semibold text-ink-600">For Date<input aria-label="For Date" type="date" value={checkinFilter} onChange={e=>setCheckinFilter(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal text-ink-900"/></label>
        <label className="text-xs font-semibold text-ink-600">Room number<input value={roomFilter} onChange={e=>setRoomFilter(e.target.value)} placeholder="Search room…" className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal text-ink-900"/></label>
        <label className="text-xs font-semibold text-ink-600">Guest type<select value={typeFilter} onChange={e=>setTypeFilter(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 bg-white px-3 text-sm font-normal text-ink-900"><option>All</option><option>Family</option><option>Friend</option></select></label>
        <label className="text-xs font-semibold text-ink-600">Check-out date<input type="date" value={checkoutFilter} onChange={e=>setCheckoutFilter(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal text-ink-900"/></label>
        <div className="sm:col-span-2 lg:col-span-4"><button onClick={()=>{setGlobalSearch('');setRoomFilter('');setTypeFilter('All');setCheckinFilter('');setCheckoutFilter('');}} className="text-xs font-semibold text-teal-800 underline">Clear filters</button><span className="ml-3 text-xs text-ink-500">Showing {filteredRecords.length} of {records.length} guest records. Select a check-in date to narrow the list. Excel export uses these filters.</span></div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
        {loading ? <div className="p-10 text-center text-sm text-ink-600">Loading guest records…</div> : filteredRecords.length === 0 ? <div className="p-10 text-center text-sm text-ink-600">No guest check-ins have been submitted yet.</div> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[1000px] table-fixed text-left text-sm">
            <colgroup><col className="w-[15%]"/><col className="w-[6%]"/><col className="w-[8%]"/><col className="w-[8%]"/><col className="w-[8%]"/><col className="w-[6%]"/><col className="w-[11%]"/><col className="w-[26%]"/>{(role==='owner'||role==='admin')&&<col className="w-[12%]"/>}</colgroup>
            <thead className="bg-sand-100 text-xs uppercase tracking-wide text-ink-600"><tr>{['Guest / Contact','Room','Guests','Check-in','Check-out','Type','Submitted','Verification documents'].map(label => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}{(role==='owner'||role==='admin')&&<th className="px-4 py-3 font-semibold">Actions</th>}</tr></thead>
            <tbody className="divide-y divide-sand-200">{filteredRecords.map(record => <tr key={record.id} className="align-middle hover:bg-sand-50">
              <td className="px-4 py-4"><p className="break-words font-semibold">{record.guest_name}</p><p className="mt-1 break-words text-xs text-ink-600">{record.phone_number}</p>{record.email && <p className="break-all text-xs text-ink-600">{record.email}</p>}{record.facebook && <p className="break-all text-xs text-ink-600">{record.facebook}</p>}</td>
              <td className="px-4 py-4 font-semibold">#{record.room_number}</td>
              <td className="px-4 py-4 text-xs">{record.adults} adults · {record.children} children</td>
              <td className="px-4 py-4 whitespace-nowrap text-xs">{record.checkin_date}</td>
              <td className="px-4 py-4 whitespace-nowrap text-xs">{record.checkout_date}</td>
              <td className="px-4 py-4">{record.guest_type}</td>
              <td className="px-4 py-4 text-xs">{new Date(record.created_at).toLocaleString('en-IN')}</td>
              <td className="px-4 py-4">
                <div className="grid grid-cols-[minmax(92px,1fr)_40px_40px] items-center gap-x-2 gap-y-3">
                  {(['identity','address'] as ProofKind[]).map(kind => {
                    const exists=Boolean(kind==='identity'?record.identity_proof_path:record.address_proof_path);
                    const label=kind==='identity'?'Identity proof':'Address proof';
                    return <div key={kind} className="col-span-3 grid grid-cols-subgrid items-center gap-2">
                      <span className={`text-xs font-medium ${exists?'text-teal-800':'text-danger-700'}`}>{label}: {exists?'Provided':'Missing'}</span>
                      {exists ? <><button title={`Preview ${label}`} aria-label={`Preview ${label}`} onClick={()=>void inspectProof(record,kind)} className="flex h-10 w-10 items-center justify-center rounded-lg border border-sand-300 hover:bg-sand-100"><Eye className="h-4 w-4"/></button><button title={`Download ${label}`} aria-label={`Download ${label}`} onClick={()=>void downloadProof(record,kind)} className="flex h-10 w-10 items-center justify-center rounded-lg border border-sand-300 hover:bg-sand-100"><Download className="h-4 w-4"/></button></> : <span className="col-span-2 text-xs text-ink-400">—</span>}
                    </div>;
                  })}
                </div>
              </td>
              {(role==='owner'||role==='admin')&&<td className="px-4 py-4"><div className="flex flex-col gap-2"><button type="button" onClick={()=>beginEdit(record)} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-sand-300 px-3 text-xs font-semibold hover:bg-sand-100"><Save className="h-3.5 w-3.5"/>Update</button>{role==='owner'&&<button type="button" onClick={()=>setPendingDelete(record)} disabled={deletingId!==null} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5"/>Delete</button>}</div></td>}
            </tr>)}</tbody>
          </table></div>
        )}
      </div>
      <p className="mt-3 text-xs text-ink-400">The Excel workbook includes guest details, correctly formatted stay dates, and Yes/No document indicators. Verification images remain available only through the secure preview and download controls above.</p>
      </>}
      {editingRecord&&editDraft&&(role==='admin'||role==='owner')&&<div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="edit-checkin-title"><form onSubmit={saveCheckInUpdate} className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between gap-3"><div><h3 id="edit-checkin-title" className="text-lg font-semibold text-ink-900">Update check-in</h3><p className="mt-1 text-xs text-ink-500">Room #{editingRecord.room_number} · Update guest details and stay dates.</p></div><button type="button" onClick={()=>{setEditingRecord(null);setEditDraft(null);}} aria-label="Close update form" className="rounded-lg p-2 hover:bg-sand-100"><X className="h-5 w-5"/></button></div><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-ink-600 sm:col-span-2">Guest name<input required minLength={2} value={editDraft.guest_name} onChange={e=>setEditDraft({...editDraft,guest_name:e.target.value})} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal"/></label><label className="text-xs font-semibold text-ink-600">Phone number<input required value={editDraft.phone_number} onChange={e=>setEditDraft({...editDraft,phone_number:e.target.value})} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal"/></label><label className="text-xs font-semibold text-ink-600">Email<input type="email" value={editDraft.email} onChange={e=>setEditDraft({...editDraft,email:e.target.value})} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal"/></label><label className="text-xs font-semibold text-ink-600">Facebook<input value={editDraft.facebook} onChange={e=>setEditDraft({...editDraft,facebook:e.target.value})} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal"/></label><label className="text-xs font-semibold text-ink-600">Guest type<select value={editDraft.guest_type} onChange={e=>setEditDraft({...editDraft,guest_type:e.target.value as 'Family'|'Friend'})} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 bg-white px-3 text-sm font-normal"><option>Family</option><option>Friend</option></select></label><label className="text-xs font-semibold text-ink-600">Adults<input type="number" min="0" step="1" required value={editDraft.adults} onChange={e=>setEditDraft({...editDraft,adults:Number(e.target.value)})} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal"/></label><label className="text-xs font-semibold text-ink-600">Children<input type="number" min="0" step="1" required value={editDraft.children} onChange={e=>setEditDraft({...editDraft,children:Number(e.target.value)})} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal"/></label><label className="text-xs font-semibold text-ink-600">Check-in date<input type="date" required value={editDraft.checkin_date} onChange={e=>setEditDraft({...editDraft,checkin_date:e.target.value})} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal"/></label><label className="text-xs font-semibold text-ink-600">Check-out date<input type="date" required min={editDraft.checkin_date} value={editDraft.checkout_date} onChange={e=>setEditDraft({...editDraft,checkout_date:e.target.value})} className="mt-1 min-h-10 w-full rounded-lg border border-sand-300 px-3 text-sm font-normal"/></label></div><div className="flex justify-end gap-2 border-t border-sand-200 pt-4"><button type="button" onClick={()=>{setEditingRecord(null);setEditDraft(null);}} disabled={savingEdit} className="min-h-10 rounded-lg border border-sand-300 px-4 text-sm font-semibold">Cancel</button><button type="submit" disabled={savingEdit} className="min-h-10 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white disabled:opacity-60">{savingEdit?'Updating…':'Save update'}</button></div></form></div>}
      {pendingDeleteStaff && role==='owner' && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" role="alertdialog" aria-modal="true" aria-labelledby="delete-staff-title" aria-describedby="delete-staff-description"><div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><h3 id="delete-staff-title" className="text-lg font-semibold text-ink-900">Delete staff account?</h3><p id="delete-staff-description" className="mt-2 text-sm text-ink-600">Are you sure you want to permanently delete <strong>{pendingDeleteStaff.full_name}</strong> (<strong>{pendingDeleteStaff.username}</strong>)? They will no longer be able to sign in. This cannot be undone.</p><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={()=>setPendingDeleteStaff(null)} disabled={deletingStaffId!==null} className="min-h-10 rounded-lg border border-sand-300 px-4 text-sm font-semibold">Cancel</button><button type="button" onClick={()=>void deleteStaffAccount(pendingDeleteStaff)} disabled={deletingStaffId!==null} className="min-h-10 rounded-lg bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-60">{deletingStaffId===pendingDeleteStaff.id?'Deleting…':'Delete staff account'}</button></div></div></div>}
      {pendingDelete && role==='owner' && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="alertdialog" aria-modal="true" aria-labelledby="delete-checkin-title" aria-describedby="delete-checkin-description"><div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><h3 id="delete-checkin-title" className="text-lg font-semibold text-ink-900">Delete this check-in?</h3><p id="delete-checkin-description" className="mt-2 text-sm text-ink-600">Are you sure you want to permanently delete the check-in for <strong>{pendingDelete.guest_name}</strong> in room <strong>#{pendingDelete.room_number}</strong>? This action cannot be undone.</p><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={()=>setPendingDelete(null)} disabled={deletingId!==null} className="min-h-10 rounded-lg border border-sand-300 px-4 text-sm font-semibold">Cancel</button><button type="button" onClick={()=>void deleteCheckIn(pendingDelete)} disabled={deletingId!==null} className="min-h-10 rounded-lg bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-60">{deletingId===pendingDelete.id?'Deleting…':'Delete check-in'}</button></div></div></div>}
      {image && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label={image.title} onClick={() => setImage(null)}><div className="relative max-h-[90vh] w-full max-w-4xl rounded-2xl bg-white p-3 shadow-2xl" onClick={event => event.stopPropagation()}><div className="mb-3 flex items-center justify-between gap-3"><p className="text-sm font-semibold">{image.title}</p><button onClick={() => setImage(null)} aria-label="Close image preview" className="rounded-lg p-2 hover:bg-sand-100"><X className="h-5 w-5"/></button></div><img src={image.url} alt={image.title} className="mx-auto max-h-[75vh] max-w-full object-contain"/><a href={image.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white"><ImageIcon className="h-4 w-4"/>Open original image</a></div></div>}
        </main>
      </div>
    </section>
  );
}
