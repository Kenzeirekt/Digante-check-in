import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.1';
const BUCKET_NAME='guest-documents';
const MAX_FILE_SIZE_BYTES=5*1024*1024;
const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
function jsonResponse(body:Record<string,unknown>,status=200){return new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});}
function sanitizeText(value:unknown):string{return typeof value==='string'?value.replace(/[\u0000-\u001F\u007F]/g,'').trim():'';}
function isValidUuid(value:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);}
function isValidIsoDate(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const [y,m,d]=value.split('-').map(Number);const date=new Date(Date.UTC(y,m-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d;}
function validatePhone(raw:string):string|null{const n=raw.replace(/[\s\-().]/g,'');if(!/^\+?\d+$/.test(n))return 'Phone number contains invalid characters.';if(/^\+?91\d*$/.test(n)){if(!/^[6-9]\d{9}$/.test(n.replace(/^\+?91/,'')))return 'Invalid 10-digit Indian mobile number after +91.';return null;}if(/^0\d+$/.test(n)){if(!/^[6-9]\d{9}$/.test(n.slice(1)))return 'Invalid 10-digit Indian mobile number.';return null;}if(!n.startsWith('+'))return /^[6-9]\d{9}$/.test(n)?null:'Invalid 10-digit Indian mobile number.';return /^\+[1-9]\d{6,14}$/.test(n)?null:'Invalid international phone number.';}
type Detected={mime:'image/jpeg'|'image/png'|'image/webp';ext:'jpg'|'png'|'webp'};
function detect(bytes:Uint8Array):Detected|null{if(bytes.length<12)return null;if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return {mime:'image/jpeg',ext:'jpg'};if(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10)return {mime:'image/png',ext:'png'};if(bytes[0]===82&&bytes[1]===73&&bytes[2]===70&&bytes[3]===70&&bytes[8]===87&&bytes[9]===69&&bytes[10]===66&&bytes[11]===80)return {mime:'image/webp',ext:'webp'};return null;}
async function validateImage(entry:FormDataEntryValue|null,label:string){if(!(entry instanceof File))throw new Error(`${label} image is required.`);if(entry.size<=0)throw new Error(`${label} image file is empty.`);if(entry.size>MAX_FILE_SIZE_BYTES)throw new Error(`${label} image exceeds the 5 MB limit.`);const bytes=new Uint8Array(await entry.arrayBuffer());const detected=detect(bytes);if(!detected)throw new Error(`${label} must be a valid JPG, PNG, or WebP image.`);return {bytes,detected};}
async function uploadObject(url:string,serviceKey:string,path:string,bytes:Uint8Array,mime:string){
 const encodedPath=path.split('/').map(encodeURIComponent).join('/');
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),30000);
 try{
  const response=await fetch(url+'/storage/v1/object/'+BUCKET_NAME+'/'+encodedPath,{method:'POST',headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':mime,'x-upsert':'false'},body:bytes,signal:controller.signal});
  if(!response.ok){const detail=(await response.text()).slice(0,500);throw new Error(detail||'Storage returned HTTP '+response.status+'.');}
 }catch(error){
  if(error instanceof Error&&error.name==='AbortError')throw new Error('Document storage timed out after 30 seconds. Please retry with smaller images or a more stable connection.');
  throw error;
 }finally{clearTimeout(timer);}
}


Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return jsonResponse({success:false,error:'Method not allowed.'},405);
 const url=Deno.env.get('SUPABASE_URL'),serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!serviceKey)return jsonResponse({success:false,error:'Server configuration is incomplete.'},500);
 const authorization=req.headers.get('Authorization')??'';
 const bearer=authorization.match(/^Bearer\s+(.+)$/i);
 if(!bearer)return jsonResponse({success:false,error:'Sign in is required to submit a check-in.'},401);
 const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await db.auth.getUser(bearer[1]);
 if(authError||!authData.user)return jsonResponse({success:false,error:'Your session is invalid or expired. Please sign in again.'},401);
 const accountRole=String(authData.user.app_metadata?.role??'');
 if(!['guest','staff','admin','owner'].includes(accountRole))return jsonResponse({success:false,error:'This account is not authorized to submit check-ins.'},403);
 let form:FormData;try{form=await req.formData();}catch{return jsonResponse({success:false,error:'Invalid multipart form payload.'},400);}
 const roomId=sanitizeText(form.get('room_id'));
 const guestType=sanitizeText(form.get('guest_type'));
 const checkinDate=sanitizeText(form.get('checkin_date'));
 const checkoutDate=sanitizeText(form.get('checkout_date'));
 if(!isValidUuid(roomId))return jsonResponse({success:false,error:'Invalid room selection.'},400);
 if(guestType!=='Family'&&guestType!=='Friend')return jsonResponse({success:false,error:'Guest type must be Family or Friend.'},400);
 if(!isValidIsoDate(checkinDate)||!isValidIsoDate(checkoutDate)||checkoutDate<=checkinDate)return jsonResponse({success:false,error:'Check-in and check-out dates must be valid, and check-out must be later.'},400);
 let applicants: any[];try{applicants=JSON.parse(sanitizeText(form.get('applicants')));}catch{return jsonResponse({success:false,error:'Guest list is missing or invalid.'},400);}
 if(!Array.isArray(applicants)||applicants.length<1||applicants.length>50)return jsonResponse({success:false,error:'Guest list must contain between 1 and 50 guests.'},400);
 if(guestType==='Family'&&applicants.length!==1)return jsonResponse({success:false,error:'Family check-in must be submitted as one family record.'},400);
 const normalized=applicants.map((a,i)=>({guest_name:sanitizeText(a?.guestName),phone_number:sanitizeText(a?.phoneNumber),email:sanitizeText(a?.email),facebook:sanitizeText(a?.facebook),adults:Number(a?.adults),children:Number(a?.children),index:i}));
 let adults=0,children=0;
 for(const guest of normalized){
  if(guest.guest_name.length<2||guest.guest_name.length>120)return jsonResponse({success:false,error:`Guest ${guest.index+1}: name must be between 2 and 120 characters.`},400);
  const phoneError=validatePhone(guest.phone_number);if(phoneError)return jsonResponse({success:false,error:`Guest ${guest.index+1}: ${phoneError}`},400);
  if(guest.email&&(guest.email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(guest.email)))return jsonResponse({success:false,error:`Guest ${guest.index+1}: invalid email address.`},400);
  if(guest.facebook.length>200||/^(javascript|data|vbscript):/i.test(guest.facebook))return jsonResponse({success:false,error:`Guest ${guest.index+1}: invalid Facebook entry.`},400);
  if(!Number.isInteger(guest.adults)||!Number.isInteger(guest.children)||guest.adults<0||guest.children<0||guest.adults+guest.children!==1&&guestType==='Friend')return jsonResponse({success:false,error:'Each friend entry must represent exactly one adult or one child.'},400);
  adults+=guest.adults;children+=guest.children;
 }
 if(guestType==='Family'&&(!Number.isInteger(normalized[0].adults)||!Number.isInteger(normalized[0].children)||normalized[0].adults<0||normalized[0].children<0||adults+children<1))return jsonResponse({success:false,error:'Family guest counts are invalid.'},400);
 if(adults+children!==normalized.length&&guestType==='Friend')return jsonResponse({success:false,error:'Guest count does not match the submitted applicants.'},400);
 const {data:room,error:roomError}=await db.from('rooms').select('id,room_number,is_active').eq('id',roomId).eq('is_active',true).maybeSingle();
 if(roomError)return jsonResponse({success:false,error:'Unable to verify selected room.'},500);
 if(!room)return jsonResponse({success:false,error:'Selected room is no longer active or available.'},400);
 const {data:overlap,error:overlapError}=await db.from('guest_checkins').select('id').eq('room_id',roomId).lt('checkin_date',checkoutDate).gt('checkout_date',checkinDate).limit(1).maybeSingle();
 if(overlapError)return jsonResponse({success:false,error:'Unable to verify room booking dates. Please try again.'},500);
 if(overlap)return jsonResponse({success:false,error:'This room has already been booked for some or all of the selected dates. Please choose another room or change your dates.'},409);
 const uploaded:string[]=[];
 const rows:Record<string,unknown>[]=[];
 try{
  for(const guest of normalized){
   const id=crypto.randomUUID();
   const identity=await validateImage(form.get(`identity_proof_${guest.index}`),`Guest ${guest.index+1} identity proof`);
   const address=await validateImage(form.get(`address_proof_${guest.index}`),`Guest ${guest.index+1} address proof`);
   const identityPath=`${id}/identity-proof.${identity.detected.ext}`;
   const addressPath=`${id}/address-proof.${address.detected.ext}`;
   await Promise.all([
    uploadObject(url,serviceKey,identityPath,identity.bytes,identity.detected.mime).catch(error=>{throw new Error(`Guest ${guest.index+1} identity upload failed: ${error instanceof Error?error.message:String(error)}`);}),
    uploadObject(url,serviceKey,addressPath,address.bytes,address.detected.mime).catch(error=>{throw new Error(`Guest ${guest.index+1} address upload failed: ${error instanceof Error?error.message:String(error)}`);})
   ]);
   uploaded.push(identityPath,addressPath);
   rows.push({id,room_id:room.id,room_number:room.room_number,user_id:accountRole==='guest'?authData.user.id:null,created_by:authData.user.id,guest_name:guest.guest_name,phone_number:guest.phone_number,email:guest.email||null,facebook:guest.facebook||null,adults:guest.adults,children:guest.children,guest_type:guestType,checkin_date:checkinDate,checkout_date:checkoutDate,identity_proof_path:`${BUCKET_NAME}/${identityPath}`,address_proof_path:`${BUCKET_NAME}/${addressPath}`});
  }
  const {error:insertError}=await db.from('guest_checkins').insert(rows);
  if(insertError)throw new Error(`Failed to save guest records: ${insertError.message}`);
  return jsonResponse({success:true,checkinId:String(rows[0].id),roomNumber:room.room_number,guestName:normalized[0].guest_name,guestCount:rows.length});
 }catch(err){
  if(uploaded.length)await db.storage.from(BUCKET_NAME).remove(uploaded);
  return jsonResponse({success:false,error:err instanceof Error?err.message:'Unable to complete check-in.'},400);
 }
});
