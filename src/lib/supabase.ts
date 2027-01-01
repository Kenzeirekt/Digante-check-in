import {createClient} from '@supabase/supabase-js';
import type {
  CheckInSubmissionSuccess,
  DocumentsState,
  GuestApplicant,
  GuestDetailsFormData,
  Room,
} from '../types/checkin';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

function compareRoomNumbers(a: string, b: string): number {
  return a.localeCompare(b, undefined, {numeric: true, sensitivity: 'base'});
}

export async function fetchActiveRooms(checkinDate?: string, checkoutDate?: string): Promise<Room[]> {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error(
      'Supabase connection is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.',
    );
  }

  const {data, error} = await supabase
    .from('rooms')
    .select('id, room_number, default_adults, default_children, total_capacity, fixed_cots, possible_extra_beds, is_active')
    .order('room_number', {ascending: true});

  if (error) {
    throw new Error(`Unable to load available rooms from Supabase: ${error.message}`);
  }

  if (!data || data.length === 0) {
    throw new Error(
      'No rooms were found in the database. Please add room records in Supabase before accepting check-ins.',
    );
  }

  let unavailableIds = new Set<string>();
  if (checkinDate && checkoutDate && checkoutDate > checkinDate) {
    const {data: conflicts, error: availabilityError} = await supabase.rpc('get_unavailable_room_ids', {
      p_checkin: checkinDate,
      p_checkout: checkoutDate,
    });
    if (availabilityError) throw new Error('Unable to verify room availability: ' + availabilityError.message);
    unavailableIds = new Set((conflicts ?? []).map((row: {room_id: string}) => row.room_id));
  }
  return [...(data as Room[])].map(room => ({
    ...room,
    isAvailable: room.is_active && !unavailableIds.has(room.id),
    unavailableReason: !room.is_active ? 'Marked unavailable by resort staff' : unavailableIds.has(room.id) ? 'Already booked for these dates' : undefined,
  })).sort((a, b) => compareRoomNumbers(a.room_number, b.room_number));
}

export async function submitGuestCheckIn(
  formData: GuestDetailsFormData,
  applicants: GuestApplicant[],
  documents: DocumentsState[],
): Promise<CheckInSubmissionSuccess> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase connection is not configured. Unable to submit check-in.',
    );
  }

  const {data:sessionData}=await supabase?.auth.getSession() ?? {data:{session:null}};
  const accessToken=sessionData.session?.access_token;
  if(!accessToken) throw new Error('Please sign in before submitting a check-in.');
  const payload = new FormData();
  payload.append('room_id', formData.roomId);
  payload.append('room_number', formData.roomNumber);
  payload.append('guest_type', formData.guestType);
  payload.append('checkin_date', formData.checkinDate);
  payload.append('checkout_date', formData.checkoutDate);
  payload.append('applicants', JSON.stringify(applicants));
  applicants.forEach((_,index)=>{
    const docs=documents[index];
    if(docs?.identityProof.file) payload.append(`identity_proof_${index}`,docs.identityProof.file);
    if(docs?.addressProof.file) payload.append(`address_proof_${index}`,docs.addressProof.file);
  });

  const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/submit-checkin`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: payload,
    });
  } catch {
    throw new Error(
      'Network error while connecting to the check-in service. Please check your internet connection and try again.',
    );
  }

  let json: Record<string, unknown> | null = null;
  try {
    json = (await response.json()) as Record<string, unknown>;
  } catch {
    json = null;
  }

  if (!response.ok || !json?.success) {
    const serverMessage =
      typeof json?.error === 'string' && json.error.trim().length > 0
        ? json.error
        : `Check-in submission failed (status ${response.status}). Please try again.`;
    throw new Error(serverMessage);
  }

  return {
    checkinId: String(json.checkinId ?? ''),
    roomNumber: String(json.roomNumber ?? formData.roomNumber),
    guestName: String(json.guestName ?? formData.guestName.trim()),
    checkinDate: formData.checkinDate,
    checkoutDate: formData.checkoutDate,
    adults: formData.adults,
    children: formData.children,
  };
}
