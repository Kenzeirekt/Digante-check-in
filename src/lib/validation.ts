import type {
  DocumentsState,
  FieldErrors,
  GuestDetailsFormData,
} from '../types/checkin';

export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  if (!isValidIsoDate(dateStr)) {
    return getTodayDateString();
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function formatDateDisplay(value: string): string {
  if (!isValidIsoDate(value)) {
    return value;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function normalizePhoneInput(raw: string): string {
  return raw.replace(/[\s\-().]/g, '');
}

export function validatePhoneNumber(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) {
    return 'Please enter a valid mobile number.';
  }

  const normalized = normalizePhoneInput(trimmed);

  // Reject characters other than leading '+' and digits
  if (!/^\+?\d+$/.test(normalized)) {
    return 'Phone number may only contain digits, spaces, hyphens, and an optional leading + country code.';
  }

  // Indian mobile number formats:
  // 10 digits starting with 6-9, optional 0 prefix, optional 91 or +91 prefix
  if (/^\+?91\d*$/.test(normalized)) {
    const localDigits = normalized.replace(/^\+?91/, '');
    if (!/^[6-9]\d{9}$/.test(localDigits)) {
      return 'Enter a valid 10-digit Indian mobile number after +91 (starting with 6–9).';
    }
    return undefined;
  }

  if (/^0\d+$/.test(normalized)) {
    const localDigits = normalized.slice(1);
    if (!/^[6-9]\d{9}$/.test(localDigits)) {
      return 'Enter a valid 10-digit Indian mobile number (starting with 6–9).';
    }
    return undefined;
  }

  if (!normalized.startsWith('+')) {
    if (!/^[6-9]\d{9}$/.test(normalized)) {
      return 'Enter a valid 10-digit Indian mobile number (starting with 6–9), or include a + country code.';
    }
    return undefined;
  }

  // Non-India international E.164 format (+ followed by 7 to 15 digits)
  if (!/^\+[1-9]\d{6,14}$/.test(normalized)) {
    return 'Enter a valid international phone number with country code (e.g. +44 7700 900077).';
  }

  return undefined;
}

export function validateEmail(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) {
    return undefined;
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(trimmed)) {
    return 'Please enter a valid email address or leave this field blank.';
  }
  return undefined;
}

export function validateFacebook(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) {
    return undefined;
  }
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return 'Please enter a valid Facebook profile name or URL.';
  }
  if (trimmed.length > 200) {
    return 'Facebook profile entry must be 200 characters or fewer.';
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return 'Please enter a valid http(s) Facebook URL or profile name.';
      }
    } catch {
      return 'Please enter a valid Facebook URL or profile name.';
    }
  }
  return undefined;
}

export function validateStep1(data: GuestDetailsFormData): FieldErrors {
  const errors: FieldErrors = {};

  if (!data.roomId || !data.roomNumber) {
    errors.roomId = 'Please select a room number.';
  }

  const trimmedName = data.guestName.trim();
  if (!trimmedName) {
    errors.guestName = 'Guest full name is required.';
  } else if (trimmedName.length < 2) {
    errors.guestName = 'Guest name must be at least 2 characters.';
  } else if (trimmedName.length > 120) {
    errors.guestName = 'Guest name must be 120 characters or fewer.';
  }

  const phoneError = validatePhoneNumber(data.phoneNumber);
  if (phoneError) {
    errors.phoneNumber = phoneError;
  }

  const emailError = validateEmail(data.email);
  if (emailError) {
    errors.email = emailError;
  }

  const facebookError = validateFacebook(data.facebook);
  if (facebookError) {
    errors.facebook = facebookError;
  }

  if (!Number.isInteger(data.adults) || data.adults < 0) {
    errors.adults = 'Adults cannot be negative.';
  }
  if (!Number.isInteger(data.children) || data.children < 0) {
    errors.children = 'Children cannot be negative.';
  }
  if (
    Number.isInteger(data.adults) &&
    Number.isInteger(data.children) &&
    data.adults >= 0 &&
    data.children >= 0 &&
    data.adults + data.children < 1
  ) {
    errors.heads = 'Total guests (Adults + Children) must be at least 1.';
  }

  if (data.guestType !== 'Family' && data.guestType !== 'Friend') {
    errors.guestType = 'Please select Family or Friend.';
  }

  if (!isValidIsoDate(data.checkinDate)) {
    errors.checkinDate = 'Please select a valid check-in date.';
  }

  if (!isValidIsoDate(data.checkoutDate)) {
    errors.checkoutDate = 'Please select a valid check-out date.';
  } else if (
    isValidIsoDate(data.checkinDate) &&
    data.checkoutDate <= data.checkinDate
  ) {
    errors.checkoutDate = 'Check-out date must be later than the check-in date.';
  }

  return errors;
}

export function validateDocumentFile(
  file: File | null,
  label: string,
): string | undefined {
  if (!file) {
    return `${label} image is required to complete check-in.`;
  }

  if (file.size <= 0) {
    return `The selected ${label.toLowerCase()} file appears to be empty.`;
  }

  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return `${label} image must be 5 MB or smaller.`;
  }

  const mime = file.type.toLowerCase();
  const hasAllowedMime = mime ? ALLOWED_IMAGE_MIME_TYPES.has(mime) : false;
  const hasAllowedExt = ALLOWED_IMAGE_EXTENSIONS.test(file.name);

  if (!hasAllowedMime && !hasAllowedExt) {
    return `Please upload a valid JPG, PNG, or WebP image for ${label.toLowerCase()}.`;
  }

  return undefined;
}

export function validateStep2(documents: DocumentsState): FieldErrors {
  const errors: FieldErrors = {};

  const identityError = validateDocumentFile(
    documents.identityProof.file,
    'Identity Proof',
  );
  if (identityError) {
    errors.identityProof = identityError;
  }

  const addressError = validateDocumentFile(
    documents.addressProof.file,
    'Address Proof',
  );
  if (addressError) {
    errors.addressProof = addressError;
  }

  return errors;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
