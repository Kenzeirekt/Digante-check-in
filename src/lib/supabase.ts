import {createClient} from '@supabase/supabase-js';
import type {
  CheckInSubmissionSuccess,
  DocumentsState,
  GuestDetailsFormData,
  Room,
} from '../types/checkin';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;

function compareRoomNumbers(a: string, b: string): number {
  return a.localeCompare(b, undefined, {numeric: true, sensitivity: 'base'});
}

export async function fetchActiveRooms(): Promise<Room[]> {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error(
      'Supabase connection is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.',
    );
  }

  const {data, error} = await supabase
    .from('rooms')
    .select('id, room_number, default_adults, default_children, total_capacity, is_active')
    .eq('is_active', true)
    .order('room_number', {ascending: true});

  if (error) {
    throw new Error(`Unable to load available rooms from Supabase: ${error.message}`);
  }

  if (!data || data.length === 0) {
    throw new Error(
      'No active rooms were found in the database. Please add active rooms in Supabase before accepting check-ins.',
    );
  }

  return [...(data as Room[])].sort((a, b) => compareRoomNumbers(a.room_number, b.room_number));
}

export async function submitGuestCheckIn(
  formData: GuestDetailsFormData,
  documents: DocumentsState,
): Promise<CheckInSubmissionSuccess> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase connection is not configured. Unable to submit check-in.',
    );
  }

  if (!documents.identityProof.file || !documents.addressProof.file) {
    throw new Error('Both Identity Proof and Address Proof images are required.');
  }

  const payload = new FormData();
  payload.append('room_id', formData.roomId);
  payload.append('room_number', formData.roomNumber);
  payload.append('guest_name', formData.guestName.trim());
  payload.append('phone_number', formData.phoneNumber.trim());
  payload.append('email', formData.email.trim());
  payload.append('facebook', formData.facebook.trim());
  payload.append('adults', String(formData.adults));
  payload.append('children', String(formData.children));
  payload.append('guest_type', formData.guestType);
  payload.append('checkin_date', formData.checkinDate);
  payload.append('checkout_date', formData.checkoutDate);
  payload.append('identity_proof', documents.identityProof.file);
  payload.append('address_proof', documents.addressProof.file);

  const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/submit-checkin`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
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
