import {AlertCircle, ArrowRight, Minus, Plus} from 'lucide-react';
import {addDaysToDateString} from '../lib/validation';
import type {
  FieldErrorKey,
  FieldErrors,
  GuestDetailsFormData,
  GuestType,
  Room,
  FriendGuestDetails,
} from '../types/checkin';
import {RoomSelector} from './RoomSelector';

interface GuestDetailsFormProps {
  formData: GuestDetailsFormData;
  rooms: Room[];
  roomsLoading: boolean;
  roomsError: string | null;
  errors: FieldErrors;
  onRetryRooms: () => void;
  onSelectRoom: (room: Room) => void;
  onFieldChange: <K extends keyof GuestDetailsFormData>(
    field: K,
    value: GuestDetailsFormData[K],
  ) => void;
  onClearError: (...keys: FieldErrorKey[]) => void;
  friendGuests: FriendGuestDetails[];
  onFriendGuestChange: (index: number, field: keyof FriendGuestDetails, value: string) => void;
  onNext: () => void;
}

export function GuestDetailsForm({
  formData,
  rooms,
  roomsLoading,
  roomsError,
  errors,
  onRetryRooms,
  onSelectRoom,
  onFieldChange,
  onClearError,
  onNext,
  friendGuests,
  onFriendGuestChange,
}: GuestDetailsFormProps) {
  const selectedRoom =
    rooms.find((room) => room.id === formData.roomId) ?? null;

  const minCheckoutDate = addDaysToDateString(formData.checkinDate, 1);

  function handleHeadInputChange(
    field: 'adults' | 'children',
    rawValue: string,
  ) {
    if (rawValue === '') {
      onFieldChange(field, 0);
      onClearError(field, 'heads');
      return;
    }
    const parsed = Number.parseInt(rawValue, 10);
    if (Number.isNaN(parsed)) {
      return;
    }
    onFieldChange(field, Math.max(0, parsed));
    onClearError(field, 'heads');
  }

  function stepHeadCount(field: 'adults' | 'children', delta: number) {
    const nextValue = Math.max(0, formData[field] + delta);
    onFieldChange(field, nextValue);
    onClearError(field, 'heads');
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    onNext();
  }

  const inputBaseClass =
    'min-h-[48px] w-full rounded-xl border bg-white px-4 py-2.5 text-base text-ink-900 placeholder:text-ink-400 transition-colors focus:outline-none';

  const getInputBorderClass = (hasError?: string) =>
    hasError
      ? 'border-danger-700 ring-1 ring-danger-700/20 focus:border-danger-700'
      : 'border-sand-300 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="border-b border-sand-200 pb-4">
        <h2 className="font-display text-2xl font-semibold text-ink-900 sm:text-[28px]">
          Guest Details
        </h2>
        <p className="mt-1 text-sm text-ink-600">
          Please enter guest details to begin check-in. Fields marked with{' '}
          <span className="font-semibold text-danger-700">*</span> are required.
        </p>
      </div>

      {/* 1. Select Room Number * */}
      <RoomSelector
        rooms={rooms}
        selectedRoomId={formData.roomId}
        loading={roomsLoading}
        error={roomsError}
        fieldError={errors.roomId}
        onRetryLoad={onRetryRooms}
        onSelectRoom={(room) => {
          onSelectRoom(room);
          onClearError('roomId', 'adults', 'children', 'heads');
        }}
      />

      {/* 2. Guest Name * and 3. Phone Number * */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="guestName"
            className="mb-1.5 block text-sm font-semibold text-ink-900"
          >
            Guest Name <span className="text-danger-700">*</span>
          </label>
          <input
            id="guestName"
            name="guestName"
            type="text"
            autoComplete="name"
            value={formData.guestName}
            onChange={(e) => {
              onFieldChange('guestName', e.target.value);
              onClearError('guestName');
            }}
            placeholder="Full name as on ID"
            aria-invalid={Boolean(errors.guestName)}
            aria-describedby={errors.guestName ? 'guestName-error' : undefined}
            className={`${inputBaseClass} ${getInputBorderClass(errors.guestName)}`}
          />
          {errors.guestName && (
            <p
              id="guestName-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger-700"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.guestName}</span>
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="phoneNumber"
            className="mb-1.5 block text-sm font-semibold text-ink-900"
          >
            Phone Number <span className="text-danger-700">*</span>
          </label>
          <input
            id="phoneNumber"
            name="phoneNumber"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={formData.phoneNumber}
            onChange={(e) => {
              onFieldChange('phoneNumber', e.target.value);
              onClearError('phoneNumber');
            }}
            placeholder="+91 98300 00000"
            aria-invalid={Boolean(errors.phoneNumber)}
            aria-describedby={
              errors.phoneNumber ? 'phoneNumber-error' : 'phoneNumber-hint'
            }
            className={`${inputBaseClass} tabular-nums ${getInputBorderClass(errors.phoneNumber)}`}
          />
          {errors.phoneNumber ? (
            <p
              id="phoneNumber-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger-700"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.phoneNumber}</span>
            </p>
          ) : (
            <p id="phoneNumber-hint" className="mt-1.5 text-xs text-ink-400">
              10-digit Indian mobile or international number with + code
            </p>
          )}
        </div>
      </div>

      {/* 4. Email (optional) and 5. Facebook (optional) */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-sm font-semibold text-ink-900"
          >
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={formData.email}
            onChange={(e) => {
              onFieldChange('email', e.target.value);
              onClearError('email');
            }}
            placeholder="guest@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'email-error' : undefined}
            className={`${inputBaseClass} ${getInputBorderClass(errors.email)}`}
          />
          {errors.email && (
            <p
              id="email-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger-700"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.email}</span>
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="facebook"
            className="mb-1.5 block text-sm font-semibold text-ink-900"
          >
            Facebook
          </label>
          <input
            id="facebook"
            name="facebook"
            type="text"
            value={formData.facebook}
            onChange={(e) => {
              onFieldChange('facebook', e.target.value);
              onClearError('facebook');
            }}
            placeholder="Profile name or URL"
            aria-invalid={Boolean(errors.facebook)}
            aria-describedby={errors.facebook ? 'facebook-error' : undefined}
            className={`${inputBaseClass} ${getInputBorderClass(errors.facebook)}`}
          />
          {errors.facebook && (
            <p
              id="facebook-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger-700"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.facebook}</span>
            </p>
          )}
        </div>
      </div>


      {formData.guestType === 'Friend' && (formData.adults + formData.children > 1) && (
        <section className="space-y-4 rounded-xl border border-teal-700/20 bg-teal-50/40 p-4">
          <div><h3 className="font-semibold text-ink-900">Additional friends</h3><p className="mt-1 text-xs text-ink-600">Enter the name and phone number for each remaining guest. The first guest is the main entry above.</p></div>
          {Array.from({length: Math.max(0, formData.adults + formData.children - 1)}, (_, index) => {
            const member = friendGuests[index] ?? {guestName:'', phoneNumber:''};
            return <div key={index} className="grid grid-cols-1 gap-3 rounded-lg border border-sand-200 bg-white p-3 sm:grid-cols-2">
              <div><label className="mb-1 block text-xs font-semibold">Friend {index + 2} name <span className="text-danger-700">*</span></label><input value={member.guestName} onChange={e=>onFriendGuestChange(index,'guestName',e.target.value)} placeholder="Full name" className={inputBaseClass}/></div>
              <div><label className="mb-1 block text-xs font-semibold">Friend {index + 2} phone <span className="text-danger-700">*</span></label><input type="tel" value={member.phoneNumber} onChange={e=>onFriendGuestChange(index,'phoneNumber',e.target.value)} placeholder="+91 98300 00000" className={inputBaseClass}/></div>
            </div>;
          })}
          {errors.friendGuests && <p role="alert" className="text-xs font-medium text-danger-700">{errors.friendGuests}</p>}
        </section>
      )}

      {/* 6. Number of Heads * */}
      <div>
        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-sm font-semibold text-ink-900">
            Number of Heads <span className="text-danger-700">*</span>
          </span>
          {selectedRoom && (
            <span className="text-xs text-ink-600 tabular-nums">
              Room {selectedRoom.room_number} default:{' '}
              {selectedRoom.default_adults} Adults ·{' '}
              {selectedRoom.default_children} Children
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          {/* Adults */}
          <div className="rounded-xl border border-sand-200 bg-sand-50/70 p-3">
            <label
              htmlFor="adults"
              className="mb-2 block text-xs font-semibold text-ink-600"
            >
              Adults
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepHeadCount('adults', -1)}
                disabled={formData.adults <= 0}
                aria-label="Decrease adults"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-sand-300 bg-white text-ink-900 transition-colors hover:bg-sand-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                id="adults"
                name="adults"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={formData.adults}
                onChange={(e) => handleHeadInputChange('adults', e.target.value)}
                aria-invalid={Boolean(errors.adults || errors.heads)}
                className="min-h-[44px] w-full min-w-0 rounded-lg border border-sand-300 bg-white px-2 text-center text-base font-semibold text-ink-900 tabular-nums focus:border-teal-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => stepHeadCount('adults', 1)}
                aria-label="Increase adults"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-sand-300 bg-white text-ink-900 transition-colors hover:bg-sand-100 focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Children */}
          <div className="rounded-xl border border-sand-200 bg-sand-50/70 p-3">
            <label
              htmlFor="children"
              className="mb-2 block text-xs font-semibold text-ink-600"
            >
              Children
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepHeadCount('children', -1)}
                disabled={formData.children <= 0}
                aria-label="Decrease children"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-sand-300 bg-white text-ink-900 transition-colors hover:bg-sand-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                id="children"
                name="children"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={formData.children}
                onChange={(e) =>
                  handleHeadInputChange('children', e.target.value)
                }
                aria-invalid={Boolean(errors.children || errors.heads)}
                className="min-h-[44px] w-full min-w-0 rounded-lg border border-sand-300 bg-white px-2 text-center text-base font-semibold text-ink-900 tabular-nums focus:border-teal-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => stepHeadCount('children', 1)}
                aria-label="Increase children"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-sand-300 bg-white text-ink-900 transition-colors hover:bg-sand-100 focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {(errors.heads || errors.adults || errors.children) && (
          <p
            role="alert"
            className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger-700"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.heads || errors.adults || errors.children}</span>
          </p>
        )}
      </div>

      {/* 7. Family / Friend * */}
      <div>
        <span
          id="guest-type-label"
          className="mb-1.5 block text-sm font-semibold text-ink-900"
        >
          Family / Friend <span className="text-danger-700">*</span>
        </span>
        <div
          role="radiogroup"
          aria-labelledby="guest-type-label"
          className="grid grid-cols-2 gap-3 rounded-xl border border-sand-200 bg-sand-100/70 p-1.5"
        >
          {(['Family', 'Friend'] as GuestType[]).map((option) => {
            const isSelected = formData.guestType === option;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => {
                  onFieldChange('guestType', option);
                  onClearError('guestType');
                }}
                className={`min-h-[46px] rounded-lg px-4 py-2.5 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                  isSelected
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'bg-transparent text-ink-600 hover:bg-white/70 hover:text-ink-900'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
        {errors.guestType && (
          <p
            role="alert"
            className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger-700"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.guestType}</span>
          </p>
        )}
      </div>

      {/* 8. Check-in Date * and 9. Check-out Date * */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="checkinDate"
            className="mb-1.5 block text-sm font-semibold text-ink-900"
          >
            Check-in Date <span className="text-danger-700">*</span>
          </label>
          <input
            id="checkinDate"
            name="checkinDate"
            type="date"
            value={formData.checkinDate}
            onChange={(e) => {
              const nextCheckin = e.target.value;
              onFieldChange('checkinDate', nextCheckin);
              onClearError('checkinDate', 'checkoutDate');
            }}
            aria-invalid={Boolean(errors.checkinDate)}
            aria-describedby={
              errors.checkinDate ? 'checkinDate-error' : undefined
            }
            className={`${inputBaseClass} tabular-nums ${getInputBorderClass(errors.checkinDate)}`}
          />
          {errors.checkinDate && (
            <p
              id="checkinDate-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger-700"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.checkinDate}</span>
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="checkoutDate"
            className="mb-1.5 block text-sm font-semibold text-ink-900"
          >
            Check-out Date <span className="text-danger-700">*</span>
          </label>
          <input
            id="checkoutDate"
            name="checkoutDate"
            type="date"
            min={minCheckoutDate}
            value={formData.checkoutDate}
            onChange={(e) => {
              onFieldChange('checkoutDate', e.target.value);
              onClearError('checkoutDate');
            }}
            aria-invalid={Boolean(errors.checkoutDate)}
            aria-describedby={
              errors.checkoutDate ? 'checkoutDate-error' : undefined
            }
            className={`${inputBaseClass} tabular-nums ${getInputBorderClass(errors.checkoutDate)}`}
          />
          {errors.checkoutDate && (
            <p
              id="checkoutDate-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger-700"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.checkoutDate}</span>
            </p>
          )}
        </div>
      </div>

      {/* 10. Next Button */}
      <div className="pt-2">
        <button
          type="submit"
          disabled={roomsLoading}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:ml-auto sm:w-auto sm:min-w-[200px]"
        >
          <span>Next</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
