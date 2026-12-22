import {useEffect,useState} from 'react';
import {ArrowLeft,Eye,EyeOff,KeyRound,LockKeyhole,LogIn,Mail,ShieldCheck,UserPlus} from 'lucide-react';
import {supabase} from '../lib/supabase';

type View='login'|'signup'|'forgot'|'reset';
export function AuthPortal(){
 const [view,setView]=useState<View>(()=>window.location.hash.includes('type=invite')?'reset':'login');
 const [fullName,setFullName]=useState('');
 const [phone,setPhone]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [attempts,setAttempts]=useState(0);
 const [busy,setBusy]=useState(false);
 const [showPassword,setShowPassword]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [needsConfirmation,setNeedsConfirmation]=useState(false);
 useEffect(()=>{
  if(window.location.hash.includes('type=invite'))setNotice('Set a password to activate your resort staff account.');
  if(!supabase)return;
  const {data}=supabase.auth.onAuthStateChange((event)=>{
   if(event==='PASSWORD_RECOVERY'){setView('reset');setPassword('');setConfirmPassword('');setError('');setNotice('Choose a new password for your account.');}
  });
  return ()=>data.subscription.unsubscribe();
 },[]);
 function switchView(next:View){setView(next);setError('');setNotice('');setNeedsConfirmation(false);setPassword('');setConfirmPassword('');}
 async function resendConfirmation(){
  if(!supabase||!email.trim())return;
  setBusy(true);setError('');setNotice('');
  try{
   const {error:resendError}=await supabase.auth.resend({type:'signup',email:email.trim().toLowerCase(),options:{emailRedirectTo:`${window.location.origin}/`}});
   if(resendError)throw resendError;
   setNotice('A new verification email has been requested. Check your inbox and spam folder.');
   setNeedsConfirmation(false);
  }catch(err){setError(err instanceof Error?err.message:'Unable to resend the verification email.');}
  finally{setBusy(false);}
 }
 async function submit(e:React.FormEvent){
  e.preventDefault();if(!supabase)return;
  setBusy(true);setError('');setNotice('');
  try{
   if(view==='login'){
    const {error:authError}=await supabase.auth.signInWithPassword({email:email.trim().toLowerCase(),password});
    if(authError){setAttempts(v=>v+1);if(authError.code==='email_not_confirmed'){setNeedsConfirmation(true);throw new Error('Your email address has not been verified yet. Resend the confirmation email below, then try signing in again.');}throw new Error('Email or password is incorrect. Please try again.');}
    setAttempts(0);
   }else if(view==='signup'){
    if(fullName.trim().length<2)throw new Error('Please enter your full name.');
    if(password.length<8)throw new Error('Use a password with at least 8 characters.');
    if(password!==confirmPassword)throw new Error('The passwords do not match.');
    const {data,error:authError}=await supabase.auth.signUp({email:email.trim().toLowerCase(),password,options:{data:{full_name:fullName.trim(),phone_number:phone.trim()},emailRedirectTo:`${window.location.origin}/`}});
    if(authError)throw authError;
    if(data.session) setNotice('Your account has been created. You can now continue.');
    else setNotice('Account created. Check your email and confirm your address before signing in.');
    setView('login');setPassword('');setConfirmPassword('');
   }else if(view==='forgot'){
    const {error:authError}=await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(),{redirectTo:`${window.location.origin}/`});
    if(authError)throw authError;
    setNotice('If an account exists for that email, a password reset link has been sent.');
   }else{
    if(password.length<8)throw new Error('Use a password with at least 8 characters.');
    if(password!==confirmPassword)throw new Error('The passwords do not match.');
    const {error:authError}=await supabase.auth.updateUser({password});
    if(authError)throw authError;
    setNotice('Password updated. You are now signed in.');
    window.history.replaceState(null,'',window.location.pathname+window.location.search);
    setView('login');setAttempts(0);setPassword('');setConfirmPassword('');
   }
  }catch(err){setError(err instanceof Error?err.message:'Something went wrong. Please try again.');}
  finally{setBusy(false);}
 }
 const title=view==='login'?'Welcome back':view==='signup'?'Create your guest account':view==='forgot'?'Reset your password':'Choose a new password';
 return <main className="flex min-h-dvh items-center justify-center bg-sand-50 px-4 py-10 text-ink-900">
  <section className="w-full max-w-md rounded-3xl border border-sand-200 bg-white p-6 shadow-sm sm:p-8">
   <div className="mb-7 text-center"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white"><ShieldCheck className="h-6 w-6"/></div><p className="text-xs font-semibold tracking-[0.2em] text-teal-800">DIGANTE RESORTS</p><p className="mt-1 text-xs text-ink-500">GUEST & STAFF PORTAL</p><h1 className="mt-5 font-display text-2xl font-semibold">{title}</h1><p className="mt-1 text-sm text-ink-500">{view==='login'?'Sign in to continue to your check-in portal.':view==='signup'?'Create an account to submit and track your check-ins.':view==='forgot'?'Enter your registered email address.':'Your reset link has been verified.'}</p></div>
   <form onSubmit={submit} className="space-y-4">
    {view==='signup'&&<><div><label className="mb-1.5 block text-sm font-semibold">Full name</label><input autoComplete="name" required value={fullName} onChange={e=>setFullName(e.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4 outline-none focus:border-teal-700" placeholder="Your full name"/></div><div><label className="mb-1.5 block text-sm font-semibold">Phone number</label><input type="tel" autoComplete="tel" required value={phone} onChange={e=>setPhone(e.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4 outline-none focus:border-teal-700" placeholder="+91 98765 43210"/></div></>}
    {view!=='reset'&&<div><label className="mb-1.5 block text-sm font-semibold">Email address</label><input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4 outline-none focus:border-teal-700" placeholder="you@example.com"/></div>}
    {(view==='login'||view==='signup'||view==='reset')&&<div><label className="mb-1.5 block text-sm font-semibold">{view==='reset'?'New password':'Password'}</label><div className="relative"><input type={showPassword?'text':'password'} autoComplete={view==='login'?'current-password':'new-password'} required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4 pr-12 outline-none focus:border-teal-700" placeholder="At least 8 characters"/><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-ink-500">{showPassword?<EyeOff className="h-4 w-4"/>:<Eye className="h-4 w-4"/>}</button></div></div>}
    {(view==='signup'||view==='reset')&&<div><label className="mb-1.5 block text-sm font-semibold">Confirm password</label><input type="password" autoComplete="new-password" required minLength={8} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="min-h-12 w-full rounded-xl border border-sand-300 px-4 outline-none focus:border-teal-700" placeholder="Enter password again"/></div>}
    {error&&<p role="alert" className="rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">{error}</p>}
    {needsConfirmation&&view==='login'&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-3"><p className="text-sm font-semibold text-amber-900">Email verification required</p><p className="mt-1 text-xs text-amber-800">This account exists, but its email address has not been confirmed.</p><button type="button" onClick={()=>void resendConfirmation()} disabled={busy} className="mt-2 text-sm font-semibold text-teal-800 underline disabled:opacity-50">Resend verification email</button></div>}
    {notice&&<p role="status" className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">{notice}</p>}
    {view==='login'&&<button type="button" onClick={()=>switchView('forgot')} className="block text-sm font-semibold text-teal-800 underline">Forgot password?</button>}
    {view==='login'&&attempts>=3&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-3"><p className="text-sm font-semibold text-amber-900">Having trouble signing in?</p><p className="mt-1 text-xs text-amber-800">You've had three unsuccessful attempts. You can reset your password using your email.</p><button type="button" onClick={()=>switchView('forgot')} className="mt-2 text-sm font-semibold text-teal-800 underline">Reset password by email</button></div>}
    <button type="submit" disabled={busy||!supabase} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 font-semibold text-white hover:bg-teal-900 disabled:opacity-60">{view==='login'?<LogIn className="h-4 w-4"/>:view==='signup'?<UserPlus className="h-4 w-4"/>:<KeyRound className="h-4 w-4"/>}{busy?'Please wait…':view==='login'?'Sign in':view==='signup'?'Create account':view==='forgot'?'Send reset link':'Update password'}</button>
   </form>
   <div className="mt-5 flex flex-col items-center gap-3 text-sm">
    {view==='login'&&<><button type="button" onClick={()=>switchView('signup')} className="font-semibold text-teal-800">Create a new guest account</button><p className="text-xs text-ink-500">Resort staff accounts are issued by an administrator.</p></>}
    {view==='signup'&&<button type="button" onClick={()=>switchView('login')} className="inline-flex items-center gap-1 text-teal-800"><ArrowLeft className="h-4 w-4"/>Back to sign in</button>}
    {view==='forgot'&&<button type="button" onClick={()=>switchView('login')} className="inline-flex items-center gap-1 text-teal-800"><ArrowLeft className="h-4 w-4"/>Back to sign in</button>}
    {view==='reset'&&<button type="button" onClick={()=>switchView('login')} className="inline-flex items-center gap-1 text-teal-800"><ArrowLeft className="h-4 w-4"/>Back to sign in</button>}
   </div>
   <p className="mt-7 text-center text-[11px] leading-relaxed text-ink-400">Your account is protected by Digante Resorts. Guests can only access their own check-in records. Staff access is granted by resort administrators.</p>
  </section>
 </main>;
}
