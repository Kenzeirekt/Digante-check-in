import {useEffect,useState} from 'react';
import {ArrowLeft,Eye,EyeOff,KeyRound,LogIn,ShieldCheck,UserPlus} from 'lucide-react';
import {supabase} from '../lib/supabase';
type View='login'|'signup'|'setup';
const endpoint=`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/account-auth`;
async function accountRequest(payload:Record<string,unknown>){
 const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_ANON_KEY},body:JSON.stringify(payload)});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error??'Account request failed.');
 return result;
}
export function AuthPortal(){
 const [view,setView]=useState<View>('login');
 const [setupRequired,setSetupRequired]=useState(false);
 const [fullName,setFullName]=useState('');
 const [phone,setPhone]=useState('');
 const [username,setUsername]=useState('');
 const [password,setPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [busy,setBusy]=useState(false);
 const [showPassword,setShowPassword]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 useEffect(()=>{void accountRequest({action:'status'}).then(r=>{setSetupRequired(Boolean(r.setupRequired));if(r.setupRequired)setView('setup');}).catch(()=>setError('Unable to connect to account service.'));},[]);
 function switchView(next:View){setView(next);setError('');setNotice('');setPassword('');setConfirmPassword('');}
 async function submit(e:React.FormEvent){
  e.preventDefault();if(!supabase)return;
  setBusy(true);setError('');setNotice('');
  try{
   if(password.length<8)throw new Error(view==='setup'?'OWNER password must contain at least 10 characters.':'Use a password with at least 8 characters.');
   if(view==='setup'&&password.length<10)throw new Error('OWNER password must contain at least 10 characters.');
   if(password!==confirmPassword&&view!=='login')throw new Error('The passwords do not match.');
   const result=await accountRequest(view==='login'?{action:'login',username:username.trim(),password}:view==='signup'?{action:'signup',username:username.trim(),fullName:fullName.trim(),phone:phone.trim(),password}:{action:'setup-owner',fullName:fullName.trim()||'Owner',password});
   if(!result.session?.access_token)throw new Error(result.error??'Account operation completed, but sign-in was not returned. Please sign in.');
   const {error:sessionError}=await supabase.auth.setSession({access_token:result.session.access_token,refresh_token:result.session.refresh_token});
   if(sessionError)throw sessionError;
   setNotice(view==='signup'?'Guest account created.':'Signed in successfully.');
  }catch(err){setError(err instanceof Error?err.message:'Something went wrong. Please try again.');}
  finally{setBusy(false);}
 }
 const title=view==='login'?'Welcome back':view==='signup'?'Create your guest account':'Initial administrator setup';
 return <main className="flex min-h-dvh items-center justify-center bg-sand-50 px-4 py-10 text-ink-900">
  <section className="w-full max-w-md rounded-3xl border border-sand-200 bg-white p-6 shadow-sm sm:p-8">
   <div className="mb-7 text-center"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white"><ShieldCheck className="h-6 w-6"/></div><p className="text-xs font-semibold tracking-[0.2em] text-teal-800">DIGANTE RESORTS</p><p className="mt-1 text-xs text-ink-500">GUEST & STAFF PORTAL</p><h1 className="mt-5 font-display text-2xl font-semibold">{title}</h1><p className="mt-1 text-sm text-ink-500">{view==='login'?'Sign in with your username and password.':view==='signup'?'Create an account to submit and track your check-ins.':'Create the permanent OWNER account to initialize resort administration.'}</p></div>
   <form onSubmit={submit} className="space-y-4">
    {view==='signup'&&<><div><label className="mb-1.5 block text-sm font-semibold">Full name</label><input autoComplete="name" required value={fullName} onChange={e=>setFullName(e.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4" placeholder="Your full name"/></div><div><label className="mb-1.5 block text-sm font-semibold">Phone number</label><input type="tel" autoComplete="tel" required value={phone} onChange={e=>setPhone(e.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4" placeholder="+91 98765 43210"/></div></>}
    {view==='setup'&&<div><label className="mb-1.5 block text-sm font-semibold">Owner display name</label><input value={fullName} onChange={e=>setFullName(e.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4" placeholder="Owner"/></div>}
    {view!=='setup'&&<div><label className="mb-1.5 block text-sm font-semibold">Username</label><input autoComplete="username" required value={username} onChange={e=>setUsername(e.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4" placeholder={view==='login'?'Enter your username':'Choose a username'}/></div>}
    <div><label className="mb-1.5 block text-sm font-semibold">Password</label><div className="relative"><input type={showPassword?'text':'password'} autoComplete={view==='login'?'current-password':'new-password'} required minLength={view==='setup'?10:8} value={password} onChange={e=>setPassword(e.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4 pr-12" placeholder={view==='setup'?'At least 10 characters':'At least 8 characters'}/><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-ink-500">{showPassword?<EyeOff className="h-4 w-4"/>:<Eye className="h-4 w-4"/>}</button></div></div>
    {view!=='login'&&<div><label className="mb-1.5 block text-sm font-semibold">Confirm password</label><input type="password" autoComplete="new-password" required minLength={8} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4" placeholder="Enter password again"/></div>}
    {error&&<p role="alert" className="rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">{error}</p>}
    {notice&&<p role="status" className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">{notice}</p>}
    <button type="submit" disabled={busy||!supabase} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 font-semibold text-white disabled:opacity-60">{view==='login'?<LogIn className="h-4 w-4"/>:view==='signup'?<UserPlus className="h-4 w-4"/>:<KeyRound className="h-4 w-4"/>}{busy?'Please wait…':view==='login'?'Sign in':view==='signup'?'Create guest account':'Create OWNER account'}</button>
   </form>
   <div className="mt-5 flex flex-col items-center gap-3 text-sm">
    {view==='login'&&!setupRequired&&<button type="button" onClick={()=>switchView('signup')} className="font-semibold text-teal-800">Create a new guest account</button>}
    {view==='signup'&&<button type="button" onClick={()=>switchView('login')} className="inline-flex items-center gap-1 text-teal-800"><ArrowLeft className="h-4 w-4"/>Back to sign in</button>}
    {view==='setup'&&<p className="text-center text-xs text-ink-500">This screen is available only before an OWNER account has been created.</p>}
    {view==='login'&&<p className="text-xs text-ink-500">Resort staff accounts are issued by an administrator.</p>}
   </div>
   <p className="mt-7 text-center text-[11px] leading-relaxed text-ink-400">Use your username, not an email address. Guest accounts and resort staff accounts are managed separately.</p>
  </section>
 </main>;
}
