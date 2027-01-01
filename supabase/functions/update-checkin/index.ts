import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
function jsonResponse(body:Record<string,unknown>,status=200){return new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});}
function clean(value:unknown):string{return typeof value==='string'?value.replace(/[\u0000-\u001F\u007F]/g,'').trim():'';}
function validUuid(value:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);}
function validDate(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const [y,m,d]=value.split('-').map(Number);const date=new Date(Date.UTC(y,m-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d;}
function validPhone(value:string){const normalized=value.replace(/[\s\-().]/g,'');if(!/^\+?\d+$/.test(normalized))return false;if(/^\+?91/.test(normalized))return /^[6-9]\d{9}$/.test(normalized.replace(/^\+?91/,''));if(!normalized.startsWith('+'))return /^[6-9]\d{9}$/.test(normalized);return /^\+[1-9]\d{6,14}$/.test(normalized);}

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return jsonResponse({success:false,error:'Method not allowed.'},405);
 const url=Deno.env.get('SUPABASE_URL'),serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!serviceKey)return jsonResponse({success:false,error:'Server configuration is incomplete.'},500);
 const bearer=(req.headers.get('Authorization')??'').match(/^Bearer\s+(.+)$/i);
 if(!bearer)return jsonResponse({success:false,error:'Sign in is required.'},401);
 const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await db.auth.getUser(bearer[1]);
 if(authError||!authData.user)return jsonResponse({success:false,error:'Your session is invalid or expired. Please sign in again.'},401);
 const role=String(authData.user.app_metadata?.role??'');
 if(!['admin','owner'].includes(role))return jsonResponse({success:false,error:'Only administrators and the owner can update check-ins.'},403);
 let body:Record<string,unknown>;
 try{body=await req.json();}catch{return jsonResponse({success:false,error:'Invalid request body.'},400);}
 const checkinId=clean(body.checkinId);
 const guestName=clean(body.guest_name);
 const phoneNumber=clean(body.phone_number);
 const email=clean(body.email);
 const facebook=clean(body.facebook);
 const guestType=clean(body.guest_type);
 const checkinDate=clean(body.checkin_date);
 const checkoutDate=clean(body.checkout_date);
 const adults=Number(body.adults),children=Number(body.children);
 if(!validUuid(checkinId))return jsonResponse({success:false,error:'Invalid check-in record.'},400);
 if(guestName.length<2||guestName.length>120)return jsonResponse({success:false,error:'Guest name must be between 2 and 120 characters.'},400);
 if(!validPhone(phoneNumber))return jsonResponse({success:false,error:'Enter a valid Indian or international phone number.'},400);
 if(email&&(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)))return jsonResponse({success:false,error:'Enter a valid email address.'},400);
 if(facebook.length>200||/^(javascript|data|vbscript):/i.test(facebook))return jsonResponse({success:false,error:'Facebook entry is invalid.'},400);
 if(guestType!=='Family'&&guestType!=='Friend')return jsonResponse({success:false,error:'Guest type must be Family or Friend.'},400);
 if(!Number.isInteger(adults)||!Number.isInteger(children)||adults<0||children<0||adults+children<1)return jsonResponse({success:false,error:'Guest counts must be whole numbers and include at least one person.'},400);
 if(!validDate(checkinDate)||!validDate(checkoutDate)||checkoutDate<=checkinDate)return jsonResponse({success:false,error:'Check-in and check-out dates must be valid, and check-out must be later.'},400);
 const {data:existing,error:readError}=await db.from('guest_checkins').select('id,room_id,room_number,created_by,created_at').eq('id',checkinId).maybeSingle();
 if(readError)return jsonResponse({success:false,error:'Unable to load the existing check-in.'},500);
 if(!existing)return jsonResponse({success:false,error:'This check-in no longer exists. Refresh the dashboard.'},404);
 const {data:overlap,error:overlapError}=await db.from('guest_checkins').select('id,created_by,created_at').eq('room_id',existing.room_id).neq('id',checkinId).lt('checkin_date',checkoutDate).gt('checkout_date',checkinDate);
 if(overlapError)return jsonResponse({success:false,error:'Unable to verify room availability. Please try again.'},500);
 const conflictsWithOtherBooking=(overlap??[]).some(row=>!(row.created_by===existing.created_by&&row.created_at===existing.created_at));
 if(conflictsWithOtherBooking)return jsonResponse({success:false,error:'The updated dates conflict with another booking for this room.'},409);
 const {data:updated,error:updateError}=await db.from('guest_checkins').update({
  guest_name:guestName,phone_number:phoneNumber,email:email||null,facebook:facebook||null,
  adults,children,guest_type:guestType,checkin_date:checkinDate,checkout_date:checkoutDate
 }).eq('id',checkinId).select('id,room_number,guest_name,phone_number,email,facebook,adults,children,guest_type,checkin_date,checkout_date,identity_proof_path,address_proof_path,created_at').single();
 if(updateError)return jsonResponse({success:false,error:'Unable to save check-in changes: '+updateError.message},500);
 return jsonResponse({success:true,record:updated});
});
