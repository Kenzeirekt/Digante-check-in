import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.1';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return reply({error:'Method not allowed.'},405);
 const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!key)return reply({error:'Server configuration is incomplete.'},500);
 const token=(req.headers.get('Authorization')??'').replace(/^Bearer\s+/i,'');
 if(!token)return reply({error:'Admin sign-in is required.'},401);
 const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:auth,error:authError}=await admin.auth.getUser(token);
 if(authError||!auth.user)return reply({error:'Invalid or expired session.'},401);
 if(auth.user.app_metadata?.role!=='admin')return reply({error:'Only administrators can invite staff.'},403);
 let body:{email?:string;fullName?:string};try{body=await req.json();}catch{return reply({error:'Invalid request.'},400);}
 const email=String(body.email??'').trim().toLowerCase();
 const fullName=String(body.fullName??'').trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||fullName.length<2||fullName.length>120)return reply({error:'Enter a valid staff name and email address.'},400);
 const {data:invited,error:inviteError}=await admin.auth.admin.inviteUserByEmail(email,{data:{full_name:fullName},redirectTo:Deno.env.get('SITE_URL')??'https://digante-check-in.vercel.app'});
 if(inviteError)return reply({error:inviteError.message},400);
 const {error:roleError}=await admin.auth.admin.updateUserById(invited.user.id,{app_metadata:{...invited.user.app_metadata,role:'staff'}});
 if(roleError)return reply({error:'Invitation created, but staff permissions could not be assigned. Contact an administrator.'},500);
 return reply({success:true,email,message:'Staff invitation sent.'});
});
