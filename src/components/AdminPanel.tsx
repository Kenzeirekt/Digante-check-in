import {useCallback, useEffect, useState} from 'react';
import {Download, Eye, FileSpreadsheet, Image as ImageIcon, LogOut, RefreshCw, X} from 'lucide-react';
import {supabase} from '../lib/supabase';

type CheckIn = {
  id: string; room_number: string; guest_name: string; phone_number: string;
  email: string | null; facebook: string | null; adults: number; children: number;
  guest_type: string; checkin_date: string; checkout_date: string;
  identity_proof_path: string | null; address_proof_path: string | null; created_at: string;
};
type ProofKind = 'identity' | 'address';

function objectPath(path: string | null): string | null {
  if (!path) return null;
  const prefix = 'guest-documents/';
  return path.startsWith(prefix) ? path.slice(prefix.length) : null;
}
function csvCell(value: unknown): string {
  const text = value == null ? '' : String(value);
  return '"' + text.replace(/"/g, '""') + '"';
}
async function signedUrl(path: string | null): Promise<string> {
  const key = objectPath(path);
  if (!supabase || !key) return '';
  const {data, error} = await supabase.storage.from('guest-documents').createSignedUrl(key, 86400);
  if (error) throw error;
  return data.signedUrl;
}

export function AdminPanel({email, onLogout}: {email: string; onLogout: () => void}) {
  const [records, setRecords] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [image, setImage] = useState<{url: string; title: string} | null>(null);
  const [exporting, setExporting] = useState(false);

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

  async function exportSpreadsheet() {
    if (!supabase || exporting) return;
    setExporting(true); setError('');
    try {
      const rows = await Promise.all(records.map(async (record) => ({
        ...record,
        identity_proof_url: await signedUrl(record.identity_proof_path),
        address_proof_url: await signedUrl(record.address_proof_path),
      })));
      const columns: (keyof typeof rows[number])[] = [
        'id','room_number','guest_name','phone_number','email','facebook','adults','children',
        'guest_type','checkin_date','checkout_date','created_at','identity_proof_path',
        'address_proof_path','identity_proof_url','address_proof_url',
      ];
      const csv = [columns.map(csvCell).join(','), ...rows.map(row => columns.map(column => csvCell(row[column])).join(','))].join('\r\n');
      const blob = new Blob(['\uFEFF', csv], {type: 'text/csv;charset=utf-8;'});
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `digante-guest-checkins-${new Date().toISOString().slice(0,10)}.csv`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Spreadsheet export failed.');
    } finally { setExporting(false); }
  }

  return (
    <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 sm:py-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Digante Resorts</p><h2 className="mt-1 text-2xl font-semibold">Admin Dashboard</h2><p className="mt-1 text-sm text-ink-600">Signed in as {email}</p></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void loadRecords()} disabled={loading} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sand-300 bg-white px-4 text-sm font-semibold hover:bg-sand-100 disabled:opacity-50"><RefreshCw className="h-4 w-4"/>Refresh</button>
          <button onClick={() => void exportSpreadsheet()} disabled={exporting || loading || records.length === 0} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"><FileSpreadsheet className="h-4 w-4"/>{exporting ? 'Preparing…' : 'Export Excel CSV'}</button>
          <button onClick={onLogout} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sand-300 bg-white px-4 text-sm font-semibold hover:bg-sand-100"><LogOut className="h-4 w-4"/>Sign out</button>
        </div>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-sand-200 bg-white p-4"><p className="text-xs text-ink-600">Total check-ins</p><p className="mt-1 text-2xl font-semibold tabular-nums">{records.length}</p></div>
        <div className="rounded-2xl border border-sand-200 bg-white p-4"><p className="text-xs text-ink-600">Adults</p><p className="mt-1 text-2xl font-semibold tabular-nums">{records.reduce((sum, row) => sum + row.adults, 0)}</p></div>
        <div className="rounded-2xl border border-sand-200 bg-white p-4"><p className="text-xs text-ink-600">Children</p><p className="mt-1 text-2xl font-semibold tabular-nums">{records.reduce((sum, row) => sum + row.children, 0)}</p></div>
      </div>
      {error && <div role="alert" className="mb-4 rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">{error}</div>}
      <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white">
        {loading ? <div className="p-10 text-center text-sm text-ink-600">Loading guest records…</div> : records.length === 0 ? <div className="p-10 text-center text-sm text-ink-600">No guest check-ins have been submitted yet.</div> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-sand-100 text-xs uppercase tracking-wide text-ink-600"><tr>{['Guest / Contact','Room','Guests','Stay','Type','Submitted','Verification documents'].map(label => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-sand-200">{records.map(record => <tr key={record.id} className="align-top hover:bg-sand-50">
              <td className="px-4 py-4"><p className="font-semibold">{record.guest_name}</p><p className="mt-1 text-xs text-ink-600">{record.phone_number}</p>{record.email && <p className="text-xs text-ink-600">{record.email}</p>}{record.facebook && <p className="text-xs text-ink-600">{record.facebook}</p>}</td>
              <td className="px-4 py-4 font-semibold">#{record.room_number}</td>
              <td className="px-4 py-4 whitespace-nowrap">{record.adults} adults · {record.children} children</td>
              <td className="px-4 py-4 whitespace-nowrap text-xs">{record.checkin_date}<br/>to {record.checkout_date}</td>
              <td className="px-4 py-4">{record.guest_type}</td>
              <td className="px-4 py-4 whitespace-nowrap text-xs">{new Date(record.created_at).toLocaleString('en-IN')}</td>
              <td className="px-4 py-4"><div className="flex flex-col gap-2">
                {(['identity','address'] as ProofKind[]).map(kind => {const exists = Boolean(kind === 'identity' ? record.identity_proof_path : record.address_proof_path); const label = kind === 'identity' ? 'Identity' : 'Address'; return <div key={kind} className="flex items-center gap-2 whitespace-nowrap"><span className={`w-16 text-xs ${exists ? 'text-teal-800' : 'text-danger-700'}`}>{label}: {exists ? 'Ready' : 'Missing'}</span>{exists && <><button title={`Preview ${label} proof`} onClick={() => void inspectProof(record,kind)} className="rounded-lg border border-sand-300 p-2 hover:bg-sand-100"><Eye className="h-4 w-4"/></button><button title={`Download ${label} proof`} onClick={() => void downloadProof(record,kind)} className="rounded-lg border border-sand-300 p-2 hover:bg-sand-100"><Download className="h-4 w-4"/></button></>}</div>;})}
              </div></td>
            </tr>)}</tbody>
          </table></div>
        )}
      </div>
      <p className="mt-3 text-xs text-ink-400">The CSV export opens in Excel and includes every submitted field plus private, time-limited document links (valid for 24 hours). Use the preview/download controls here to inspect documents securely.</p>
      {image && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label={image.title} onClick={() => setImage(null)}><div className="relative max-h-[90vh] w-full max-w-4xl rounded-2xl bg-white p-3 shadow-2xl" onClick={event => event.stopPropagation()}><div className="mb-3 flex items-center justify-between gap-3"><p className="text-sm font-semibold">{image.title}</p><button onClick={() => setImage(null)} aria-label="Close image preview" className="rounded-lg p-2 hover:bg-sand-100"><X className="h-5 w-5"/></button></div><img src={image.url} alt={image.title} className="mx-auto max-h-[75vh] max-w-full object-contain"/><a href={image.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white"><ImageIcon className="h-4 w-4"/>Open original image</a></div></div>}
    </section>
  );
}
