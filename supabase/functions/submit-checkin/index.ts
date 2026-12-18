import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const BUCKET_NAME = 'guest-documents';
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function sanitizeText(value: FormDataEntryValue | null): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function validatePhone(raw: string): string | null {
  const normalized = raw.replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(normalized)) {
    return 'Phone number contains invalid characters.';
  }

  if (/^\+?91\d*$/.test(normalized)) {
    const local = normalized.replace(/^\+?91/, '');
    if (!/^[6-9]\d{9}$/.test(local)) {
      return 'Invalid 10-digit Indian mobile number after +91.';
    }
    return null;
  }

  if (/^0\d+$/.test(normalized)) {
    if (!/^[6-9]\d{9}$/.test(normalized.slice(1))) {
      return 'Invalid 10-digit Indian mobile number.';
    }
    return null;
  }

  if (!normalized.startsWith('+')) {
    if (!/^[6-9]\d{9}$/.test(normalized)) {
      return 'Invalid 10-digit Indian mobile number.';
    }
    return null;
  }

  if (!/^\+[1-9]\d{6,14}$/.test(normalized)) {
    return 'Invalid international phone number.';
  }

  return null;
}

type DetectedImageType = {
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: 'jpg' | 'png' | 'webp';
};

function detectImageTypeFromBytes(bytes: Uint8Array): DetectedImageType | null {
  if (bytes.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return {mime: 'image/jpeg', ext: 'jpg'};
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return {mime: 'image/png', ext: 'png'};
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return {mime: 'image/webp', ext: 'webp'};
  }

  return null;
}

async function validateImageUpload(
  entry: FormDataEntryValue | null,
  label: string,
): Promise<{
  bytes: Uint8Array;
  detected: DetectedImageType;
}> {
  if (!(entry instanceof File)) {
    throw new Error(`${label} image is required.`);
  }
  if (entry.size <= 0) {
    throw new Error(`${label} image file is empty.`);
  }
  if (entry.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(`${label} image exceeds the 5 MB limit.`);
  }

  const buffer = await entry.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const detected = detectImageTypeFromBytes(bytes);

  if (!detected) {
    throw new Error(
      `${label} must be a valid JPG, PNG, or WebP image file.`,
    );
  }

  return {bytes, detected};
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {headers: corsHeaders});
  }

  if (req.method !== 'POST') {
    return jsonResponse({success: false, error: 'Method not allowed.'}, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      {success: false, error: 'Server configuration is incomplete.'},
      500,
    );
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return jsonResponse(
      {success: false, error: 'Invalid multipart form payload.'},
      400,
    );
  }

  const roomId = sanitizeText(formData.get('room_id'));
  const guestName = sanitizeText(formData.get('guest_name'));
  const phoneNumber = sanitizeText(formData.get('phone_number'));
  const email = sanitizeText(formData.get('email'));
  const facebook = sanitizeText(formData.get('facebook'));
  const adultsRaw = sanitizeText(formData.get('adults'));
  const childrenRaw = sanitizeText(formData.get('children'));
  const guestType = sanitizeText(formData.get('guest_type'));
  const checkinDate = sanitizeText(formData.get('checkin_date'));
  const checkoutDate = sanitizeText(formData.get('checkout_date'));

  if (!isValidUuid(roomId)) {
    return jsonResponse({success: false, error: 'Invalid room selection.'}, 400);
  }

  if (guestName.length < 2 || guestName.length > 120) {
    return jsonResponse(
      {success: false, error: 'Guest name must be between 2 and 120 characters.'},
      400,
    );
  }

  const phoneError = validatePhone(phoneNumber);
  if (phoneError) {
    return jsonResponse({success: false, error: phoneError}, 400);
  }

  if (email.length > 0) {
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return jsonResponse({success: false, error: 'Invalid email address.'}, 400);
    }
  }

  if (facebook.length > 200 || /^(javascript|data|vbscript):/i.test(facebook)) {
    return jsonResponse(
      {success: false, error: 'Invalid Facebook profile entry.'},
      400,
    );
  }

  const adults = Number(adultsRaw);
  const children = Number(childrenRaw);
  if (
    !Number.isInteger(adults) ||
    !Number.isInteger(children) ||
    adults < 0 ||
    children < 0 ||
    adults + children < 1 ||
    adults + children > 50
  ) {
    return jsonResponse(
      {success: false, error: 'Total guests must be at least 1 with non-negative counts.'},
      400,
    );
  }

  if (guestType !== 'Family' && guestType !== 'Friend') {
    return jsonResponse(
      {success: false, error: 'Guest type must be Family or Friend.'},
      400,
    );
  }

  if (!isValidIsoDate(checkinDate) || !isValidIsoDate(checkoutDate)) {
    return jsonResponse(
      {success: false, error: 'Check-in and check-out dates must be valid dates.'},
      400,
    );
  }

  if (checkoutDate <= checkinDate) {
    return jsonResponse(
      {success: false, error: 'Check-out date must be later than check-in date.'},
      400,
    );
  }

  let identityUpload: {bytes: Uint8Array; detected: DetectedImageType} | null = null;
  let addressUpload: {bytes: Uint8Array; detected: DetectedImageType} | null = null;
  try {
    const identityEntry = formData.get('identity_proof');
    const addressEntry = formData.get('address_proof');
    if (identityEntry !== null) {
      identityUpload = await validateImageUpload(identityEntry, 'Identity Proof');
    }
    if (addressEntry !== null) {
      addressUpload = await validateImageUpload(addressEntry, 'Address Proof');
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Invalid verification document.';
    return jsonResponse({success: false, error: message}, 400);
  }

  // Verify room exists and is active
  const {data: room, error: roomLookupError} = await supabaseAdmin
    .from('rooms')
    .select('id, room_number, is_active')
    .eq('id', roomId)
    .eq('is_active', true)
    .maybeSingle();

  if (roomLookupError) {
    return jsonResponse(
      {success: false, error: 'Unable to verify selected room.'},
      500,
    );
  }

  if (!room) {
    return jsonResponse(
      {success: false, error: 'Selected room is no longer active or available.'},
      400,
    );
  }

  const checkinId = crypto.randomUUID();
  const identityObjectPath = identityUpload
    ? `${checkinId}/identity-proof.${identityUpload.detected.ext}`
    : null;
  const addressObjectPath = addressUpload
    ? `${checkinId}/address-proof.${addressUpload.detected.ext}`
    : null;
  const uploadedPaths: string[] = [];

  try {
    if (identityUpload && identityObjectPath) {
      const {error: idUploadErr} = await supabaseAdmin.storage
        .from(BUCKET_NAME)
        .upload(identityObjectPath, identityUpload.bytes, {
          contentType: identityUpload.detected.mime,
          upsert: false,
        });
      if (idUploadErr) {
        throw new Error(`Failed to upload Identity Proof: ${idUploadErr.message}`);
      }
      uploadedPaths.push(identityObjectPath);
    }

    if (addressUpload && addressObjectPath) {
      const {error: addrUploadErr} = await supabaseAdmin.storage
        .from(BUCKET_NAME)
        .upload(addressObjectPath, addressUpload.bytes, {
          contentType: addressUpload.detected.mime,
          upsert: false,
        });
      if (addrUploadErr) {
        throw new Error(`Failed to upload Address Proof: ${addrUploadErr.message}`);
      }
      uploadedPaths.push(addressObjectPath);
    }

    const {error: insertErr} = await supabaseAdmin
      .from('guest_checkins')
      .insert({
        id: checkinId,
        room_id: room.id,
        room_number: room.room_number,
        guest_name: guestName,
        phone_number: phoneNumber,
        email: email || null,
        facebook: facebook || null,
        adults,
        children,
        guest_type: guestType,
        checkin_date: checkinDate,
        checkout_date: checkoutDate,
        identity_proof_path: identityObjectPath ? `${BUCKET_NAME}/${identityObjectPath}` : null,
        address_proof_path: addressObjectPath ? `${BUCKET_NAME}/${addressObjectPath}` : null,
      });

    if (insertErr) {
      throw new Error(`Failed to save guest record: ${insertErr.message}`);
    }

    return jsonResponse({
      success: true,
      checkinId,
      roomNumber: room.room_number,
      guestName,
    });
  } catch (err) {
    // Clean up any uploaded storage files if a later step failed
    if (uploadedPaths.length > 0) {
      await supabaseAdmin.storage.from(BUCKET_NAME).remove(uploadedPaths);
    }

    const message =
      err instanceof Error ? err.message : 'Unable to complete check-in.';
    return jsonResponse({success: false, error: message}, 500);
  }
});
