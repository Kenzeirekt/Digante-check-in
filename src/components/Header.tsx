import {useState} from 'react';
import {LockKeyhole, LogIn, X} from 'lucide-react';

interface HeaderProps {
  isAdmin: boolean;
  adminEmail: string;
  onLogin: (username: string, password: string) => Promise<void>;
  onOpenAdmin: () => void;
  onLogout: () => Promise<void>;
}
export function Header({isAdmin,adminEmail,onLogin,onOpenAdmin,onLogout}: HeaderProps) {
  const [showLogin,setShowLogin] = useState(false);
  const [username,setUsername] = useState('');
  const [password,setPassword] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { await onLogin(username.trim(),password); setShowLogin(false); setPassword(''); }
    catch(err) { setError(err instanceof Error ? err.message : 'Unable to sign in.'); }
    finally { setBusy(false); }
  }
  return (
    <header className="border-b border-sand-200 bg-white">
      <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 sm:py-5 xl:px-8">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-3"><img src="/assets/Digante%20Freedom%20to%20Breathe%20Logo.png" alt="Digante Resorts logo" className="h-24 w-24 shrink-0 object-contain sm:h-28 sm:w-28"/><div className="min-w-0"><h1 className="font-display text-2xl font-semibold tracking-wide text-teal-800 sm:text-3xl">DIGANTE RESORTS</h1>
          <p className="mt-0.5 text-sm font-medium text-ink-600">Guest Check-In · Modarmani</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-500">A Unit of Digante Resorts and Tourism Pvt Ltd</p>
          <p className="text-xs leading-relaxed text-ink-500">A-9/248, Kalyani, Nadia, West Bengal 741235</p></div></div>
        <div className="flex items-center gap-2">
          {isAdmin ? <><button onClick={onOpenAdmin} className="min-h-10 rounded-xl border border-teal-700/30 px-3 text-sm font-semibold text-teal-800 hover:bg-teal-700/5">Admin Panel</button><button onClick={() => void onLogout()} className="min-h-10 rounded-xl border border-sand-300 px-3 text-sm font-semibold hover:bg-sand-100">Sign out</button></> : <button onClick={() => setShowLogin(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-sand-300 bg-white px-3 text-sm font-semibold text-ink-900 hover:bg-sand-100"><LockKeyhole className="h-4 w-4"/>Admin Login</button>}
        </div>
      </div>
      {showLogin && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Admin login" onClick={() => setShowLogin(false)}><form onSubmit={submit} onClick={event => event.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Restricted access</p><h2 className="mt-1 text-xl font-semibold">Admin Login</h2></div><button type="button" onClick={() => setShowLogin(false)} aria-label="Close login" className="rounded-lg p-2 hover:bg-sand-100"><X className="h-5 w-5"/></button></div><label className="mb-1.5 block text-sm font-semibold" htmlFor="admin-username">Username</label><input id="admin-username" type="text" autoComplete="username" required value={username} onChange={event => setUsername(event.target.value)} className="mb-4 min-h-12 w-full rounded-xl border border-sand-300 px-4 outline-none focus:border-teal-700" placeholder="Admin username" /><label className="mb-1.5 block text-sm font-semibold" htmlFor="admin-password">Password</label><input id="admin-password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4 outline-none focus:border-teal-700" placeholder="Enter admin password"/>{error && <p role="alert" className="mt-3 rounded-lg bg-danger-50 p-3 text-sm text-danger-700">{error}</p>}<button type="submit" disabled={busy} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 font-semibold text-white hover:bg-teal-800 disabled:opacity-60"><LogIn className="h-4 w-4"/>{busy ? 'Signing in…' : 'Sign in securely'}</button><p className="mt-3 text-xs leading-relaxed text-ink-400">Admin access is restricted to the account authorized by the resort. There is no public sign-up.</p></form></div>}
    </header>
  );
}
