import {useCallback, useEffect, useRef, useState} from 'react';
import {fetchActiveRooms, submitGuestCheckIn} from '../lib/supabase';
import {
  getTodayDateString,
  validateStep1,
  validateStep2,
  validatePhoneNumber,
} from '../lib/validation';
import type {
  CheckInSubmissionSuccess,
  DocumentsState,
  FriendGuestDetails,
  GuestApplicant,
  FieldErrorKey,
  FieldErrors,
  FormStep,
  GuestDetailsFormData,
  Room,
} from '../types/checkin';
import {DocumentUpload} from '../components/DocumentUpload';
import {GuestDetailsForm} from '../components/GuestDetailsForm';
import {AuthPortal} from '../components/AuthPortal';
import {GuestHistory} from '../components/GuestHistory';
import {AdminPanel} from '../components/AdminPanel';
import {supabase} from '../lib/supabase';
import {ProgressIndicator} from '../components/ProgressIndicator';
import {SuccessScreen} from '../components/SuccessScreen';

function createInitialFormData(): GuestDetailsFormData {
  return {
    roomId: '',
    roomNumber: '',
    guestName: '',
    phoneNumber: '',
    email: '',
    facebook: '',
    adults: 1,
    children: 0,
    guestType: '',
    checkinDate: getTodayDateString(),
    checkoutDate: '',
  };
}

function createEmptyDocuments(): DocumentsState {
  return {
    identityProof: {file: null, previewUrl: null},
    addressProof: {file: null, previewUrl: null},
  };
}

export function CheckInPage() {
  const [step, setStep] = useState<FormStep>(1);
  const [accountRole,setAccountRole]=useState<string|null>(null);
  const [accountEmail,setAccountEmail]=useState('');
  const [authLoading,setAuthLoading]=useState(true);
  const [showDashboard,setShowDashboard]=useState(true);
  const [showHistory,setShowHistory]=useState(true);
  const recoveryFlow=window.location.hash.includes('type=recovery')||window.location.hash.includes('type=invite')||new URLSearchParams(window.location.search).get('type')==='recovery';
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsLoading, setRoomsLoading] = useState<boolean>(true);
  const [roomsError, setRoomsError] = useState<string | null>(null);

  const [formData, setFormData] = useState<GuestDetailsFormData>(
    createInitialFormData,
  );
  const [friendGuests, setFriendGuests] = useState<FriendGuestDetails[]>([]);
  const [documents, setDocuments] = useState<DocumentsState[]>([createEmptyDocuments()]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] =
    useState<CheckInSubmissionSuccess | null>(null);

  const submitLockRef = useRef<boolean>(false);
  const documentsRef = useRef<DocumentsState[]>(documents);
  documentsRef.current = documents;

  const loadRooms = useCallback(async () => {
    setRoomsLoading(true);
    setRoomsError(null);
    try {
      const loaded = await fetchActiveRooms(formData.checkinDate, formData.checkoutDate);
      setRooms(loaded);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to load room list from Supabase.';
      setRoomsError(message);
      setRooms([]);
    } finally {
      setRoomsLoading(false);
    }
  }, [formData.checkinDate, formData.checkoutDate]);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (!supabase) return;
    const channel = supabase.channel('guest-room-availability')
      .on('postgres_changes', {event: '*', schema: 'public', table: 'rooms'}, () => { void loadRooms(); })
      .on('postgres_changes', {event: '*', schema: 'public', table: 'guest_checkins'}, () => { void loadRooms(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadRooms]);

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return; }
    let alive=true;
    void supabase.auth.getSession().then(({data})=>{
      if(!alive)return;
      const user=data.session?.user;
      if(user){setAccountRole(String(user.app_metadata?.role??'guest'));setAccountEmail(String(user.user_metadata?.username??(user.app_metadata?.role==='owner'?'OWNER':'Your account')));}
      setAuthLoading(false);
    });
    const {data:listener}=supabase.auth.onAuthStateChange((event,session)=>{
      if(event==='PASSWORD_RECOVERY')return;
      const user=session?.user;
      if(user){setAccountRole(String(user.app_metadata?.role??'guest'));setAccountEmail(user.email??'');setShowDashboard(true);setShowHistory(true);}
      else{setAccountRole(null);setAccountEmail('');setShowDashboard(true);setShowHistory(true);}
    });
    return ()=>{alive=false;listener.subscription.unsubscribe();};
  }, []);

  async function handleLogout(){if(supabase)await supabase.auth.signOut();setAccountRole(null);setAccountEmail('');setShowDashboard(true);}



  // Revoke any active object URLs on unmount to avoid mobile memory leaks
  useEffect(() => {
    return () => {
      const current = documentsRef.current;
      current.forEach(doc => { if (doc.identityProof.previewUrl) URL.revokeObjectURL(doc.identityProof.previewUrl); if (doc.addressProof.previewUrl) URL.revokeObjectURL(doc.addressProof.previewUrl); });
    };
  }, []);

  useEffect(() => {
    if (!formData.roomId || roomsLoading) return;
    const current = rooms.find(room => room.id === formData.roomId);
    if (current && (!current.is_active || current.isAvailable === false)) {
      setFormData(prev => ({...prev, roomId: '', roomNumber: ''}));
    }
  }, [rooms, roomsLoading, formData.roomId]);

  function handleSelectRoom(room: Room) {
    if (!room.is_active || room.isAvailable === false) return;
    setFormData((prev) => ({
      ...prev,
      roomId: room.id,
      roomNumber: room.room_number,
      adults: Math.max(0, room.default_adults),
      children: Math.max(0, room.default_children),
    }));
  }

  function handleFieldChange<K extends keyof GuestDetailsFormData>(
    field: K,
    value: GuestDetailsFormData[K],
  ) {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  }

  function handleClearError(...keys: FieldErrorKey[]) {
    setErrors((prev) => {
      const next = {...prev};
      let changed = false;
      for (const key of keys) {
        if (next[key]) {
          delete next[key];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }

  function handleSelectDocument(index:number, docKey: 'identityProof' | 'addressProof', file: File) {
    const previewUrl = URL.createObjectURL(file);
    setDocuments(prev => { const next=[...prev]; while(next.length<=index) next.push(createEmptyDocuments()); const old=next[index][docKey].previewUrl; if(old) URL.revokeObjectURL(old); next[index]={...next[index],[docKey]:{file,previewUrl}}; return next; });
    setSubmitError(null);
  }

  function handleRemoveDocument(index:number, docKey: 'identityProof' | 'addressProof') { setDocuments(prev=>prev.map((item,i)=>{if(i!==index)return item; const old=item[docKey].previewUrl;if(old)URL.revokeObjectURL(old);return {...item,[docKey]:{file:null,previewUrl:null}};})); }

  function handleSetDocumentError(
    _index:number,
    docKey: 'identityProof' | 'addressProof',
    message: string | undefined,
  ) {
    setErrors((prev) => ({
      ...prev,
      [docKey]: message,
    }));
  }

  function handleNext() {
    const step1Errors = validateStep1(formData);
    if(formData.guestType==='Friend') { const needed=Math.max(0,formData.adults+formData.children-1); for(let i=0;i<needed;i++){const member=friendGuests[i]; if(!member?.guestName.trim()||member.guestName.trim().length<2||validatePhoneNumber(member?.phoneNumber??'')) step1Errors.friendGuests='Please enter a valid name and phone number for every additional friend.'; }}
    if (Object.keys(step1Errors).length > 0) {
      setErrors(step1Errors);
      window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }

    setErrors({});
    const applicantCount=formData.guestType==='Friend'?formData.adults+formData.children:1;
    setDocuments(prev=>Array.from({length:applicantCount},(_,i)=>prev[i]??createEmptyDocuments()));
    setStep(2);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  function handleBack() {
    setSubmitError(null);
    setErrors({});
    setStep(1);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  const applicants:GuestApplicant[] = formData.guestType==='Friend' ? Array.from({length:formData.adults+formData.children},(_,i)=>({guestName:i===0?formData.guestName:friendGuests[i-1]?.guestName??'',phoneNumber:i===0?formData.phoneNumber:friendGuests[i-1]?.phoneNumber??'',email:i===0?formData.email:'',facebook:i===0?formData.facebook:'',adults:i<formData.adults?1:0,children:i<formData.adults?0:1})) : [{guestName:formData.guestName,phoneNumber:formData.phoneNumber,email:formData.email,facebook:formData.facebook,adults:formData.adults,children:formData.children}];

  async function handleSubmit() {
    if (submitLockRef.current || isSubmitting) {
      return;
    }

    const step1Errors = validateStep1(formData);
    if (Object.keys(step1Errors).length > 0) {
      setErrors(step1Errors);
      setStep(1);
      window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }

    const missingIndex=applicants.findIndex((_,i)=>!documents[i]?.identityProof.file||!documents[i]?.addressProof.file);
    if(missingIndex>=0){setSubmitError(`Please upload both identity and address proof for Guest ${missingIndex+1}.`);return;}

    submitLockRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    setErrors({});

    try {
      const result = await submitGuestCheckIn(formData, applicants, documents.slice(0,applicants.length));
      documents.forEach(doc=>{if(doc.identityProof.previewUrl)URL.revokeObjectURL(doc.identityProof.previewUrl);if(doc.addressProof.previewUrl)URL.revokeObjectURL(doc.addressProof.previewUrl);});

      setSubmittedRecord(result);
      setStep('success');
      window.scrollTo({top: 0, behavior: 'smooth'});
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while submitting check-in.';
      setSubmitError(message);
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  }

  function handleNewCheckIn() {
    documents.forEach(doc=>{if(doc.identityProof.previewUrl)URL.revokeObjectURL(doc.identityProof.previewUrl);if(doc.addressProof.previewUrl)URL.revokeObjectURL(doc.addressProof.previewUrl);});
    setFormData(createInitialFormData());
    setDocuments([createEmptyDocuments()]);
    setFriendGuests([]);
    setErrors({});
    setSubmitError(null);
    setSubmittedRecord(null);
    setStep(1);
    void loadRooms();
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  if(authLoading&&!recoveryFlow)return <div className="flex min-h-dvh items-center justify-center bg-sand-50 text-sm text-ink-500">Checking your session…</div>;
  if(!accountRole||recoveryFlow)return <AuthPortal />;

  const isStaff=accountRole==='staff'||accountRole==='admin'||accountRole==='owner';
  return (
    <div className="flex min-h-dvh flex-col bg-sand-50 text-ink-900">
      <header className="border-b border-sand-200 bg-white">
        <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 xl:px-8">
          <div className="flex min-w-0 items-center gap-3"><img src="/assets/Digante%20Freedom%20to%20Breathe%20Logo.png" alt="Digante Resorts logo" className="h-24 w-24 shrink-0 object-contain sm:h-28 sm:w-28"/><div className="min-w-0"><h1 className="font-display text-2xl font-semibold tracking-wide text-teal-800">DIGANTE RESORTS</h1><p className="text-xs text-ink-500">{isStaff?'Staff Check-In Portal':'Guest Check-In Portal'} · Modarmani</p><p className="mt-1 text-xs leading-relaxed text-ink-500">A Unit of Digante Resorts and Tourism Pvt Ltd</p><p className="text-xs leading-relaxed text-ink-500">A-9/248, Kalyani, Nadia, West Bengal 741235</p></div></div>
          <div className="flex flex-wrap items-center gap-2"><span className="hidden text-xs text-ink-500 sm:inline">{accountEmail}</span>{isStaff&&<button onClick={()=>{setShowDashboard(true);setShowHistory(false);}} className="min-h-10 rounded-xl border border-sand-300 px-3 text-sm font-semibold">Dashboard</button>}{!isStaff&&<button onClick={()=>setShowHistory(v=>!v)} className="min-h-10 rounded-xl border border-sand-300 px-3 text-sm font-semibold">{showHistory?'New check-in':'My check-ins'}</button>}<button onClick={()=>void handleLogout()} className="min-h-10 rounded-xl bg-teal-800 px-3 text-sm font-semibold text-white">Sign out</button></div>
        </div>
      </header>
      {isStaff&&showDashboard ? <AdminPanel email={accountEmail} role={accountRole as 'staff'|'admin'|'owner'} onLogout={handleLogout} onNewCheckIn={()=>setShowDashboard(false)}/> :
       !isStaff&&showHistory ? <GuestHistory email={accountEmail} onNewCheckIn={()=>setShowHistory(false)}/> : <>
        <ProgressIndicator currentStep={step} />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-8 sm:py-10">
          <div className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs sm:p-8">
            {step === 1 && <GuestDetailsForm formData={formData} rooms={rooms} roomsLoading={roomsLoading} roomsError={roomsError} errors={errors} onRetryRooms={()=>{void loadRooms();}} onSelectRoom={handleSelectRoom} onFieldChange={handleFieldChange} onClearError={handleClearError} friendGuests={friendGuests} onFriendGuestChange={(index,field,value)=>{handleClearError('friendGuests');setFriendGuests(prev=>{const next=[...prev];while(next.length<=index)next.push({guestName:'',phoneNumber:''});next[index]={...next[index],[field]:value};return next;});}} onNext={handleNext}/>}
            {step === 2 && <DocumentUpload applicants={applicants} documents={documents} errors={errors} isSubmitting={isSubmitting} submitError={submitError} onSelectDocument={handleSelectDocument} onRemoveDocument={handleRemoveDocument} onSetDocumentError={handleSetDocumentError} onClearError={handleClearError} onBack={handleBack} onSubmit={()=>{void handleSubmit();}}/>}
            {step === 'success' && submittedRecord && <SuccessScreen submission={submittedRecord} onNewCheckIn={handleNewCheckIn}/>}
          </div>
          {isStaff&&<div className="mt-4 text-center"><button onClick={()=>setShowDashboard(true)} className="text-sm font-semibold text-teal-800 underline">Return to staff dashboard</button></div>}
        </main>
        <footer className="py-5 text-center text-xs text-ink-400">Digante Resorts · Mandarmoni, West Bengal</footer>
       </>}
    </div>
  );
}
