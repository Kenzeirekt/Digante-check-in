export type GuestType = 'Family' | 'Friend';

export interface Room {
  id: string;
  room_number: string;
  default_adults: number;
  default_children: number;
  total_capacity: number | null;
  fixed_cots: number;
  possible_extra_beds: number;
  is_active: boolean;
  isAvailable?: boolean;
  unavailableReason?: string;
}

export interface GuestDetailsFormData {
  roomId: string;
  roomNumber: string;
  guestName: string;
  phoneNumber: string;
  email: string;
  facebook: string;
  adults: number;
  children: number;
  guestType: GuestType | '';
  checkinDate: string;
  checkoutDate: string;
}

export interface FriendGuestDetails { guestName: string; phoneNumber: string; }

export interface GuestApplicant { guestName: string; phoneNumber: string; email: string; facebook: string; adults: number; children: number; }

export interface DocumentSelection {
  file: File | null;
  previewUrl: string | null;
}

export interface DocumentsState {
  identityProof: DocumentSelection;
  addressProof: DocumentSelection;
}

export type FormStep = 1 | 2 | 'success';

export type FieldErrorKey =
  | 'roomId'
  | 'guestName'
  | 'phoneNumber'
  | 'email'
  | 'facebook'
  | 'heads'
  | 'friendGuests'
  | 'adults'
  | 'children'
  | 'guestType'
  | 'checkinDate'
  | 'checkoutDate'
  | 'identityProof'
  | 'addressProof';

export type FieldErrors = Partial<Record<FieldErrorKey, string>>;

export interface CheckInSubmissionSuccess {
  checkinId: string;
  roomNumber: string;
  guestName: string;
  checkinDate: string;
  checkoutDate: string;
  adults: number;
  children: number;
}
