import {CheckCircle2} from 'lucide-react';
import {formatDateDisplay} from '../lib/validation';
import type {CheckInSubmissionSuccess} from '../types/checkin';

interface SuccessScreenProps {
  submission: CheckInSubmissionSuccess;
  onNewCheckIn: () => void;
}

export function SuccessScreen({submission, onNewCheckIn}: SuccessScreenProps) {
  return (
    <div className="py-4 text-center sm:py-6">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-700/10 text-teal-700">
        <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
      </div>

      <h2 className="mt-5 font-display text-2xl font-semibold text-ink-900 sm:text-3xl">
        Check-In Submitted Successfully!
      </h2>
      <p className="mt-2 text-base font-medium text-teal-800">
        Thank you for choosing Digante Resorts.
      </p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-600">
        Your registration details and verification documents have been securely
        recorded with our front desk in Mandarmoni.
      </p>

      <dl className="mx-auto mt-7 max-w-md divide-y divide-sand-200 rounded-2xl border border-sand-200 bg-sand-50/70 px-5 text-left text-sm">
        <div className="flex items-center justify-between gap-4 py-3">
          <dt className="text-ink-600">Guest Name</dt>
          <dd className="font-semibold text-ink-900">{submission.guestName}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-3">
          <dt className="text-ink-600">Room Number</dt>
          <dd className="font-semibold text-ink-900 tabular-nums">
            Room {submission.roomNumber}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-3">
          <dt className="text-ink-600">Guests</dt>
          <dd className="font-semibold text-ink-900 tabular-nums">
            {submission.adults} Adults · {submission.children} Children
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-3">
          <dt className="text-ink-600">Stay Dates</dt>
          <dd className="font-semibold text-ink-900 tabular-nums">
            {formatDateDisplay(submission.checkinDate)} –{' '}
            {formatDateDisplay(submission.checkoutDate)}
          </dd>
        </div>
        {submission.checkinId && (
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-ink-600">Reference ID</dt>
            <dd className="font-mono text-xs font-medium text-ink-600 tabular-nums">
              {submission.checkinId.slice(0, 8).toUpperCase()}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-8">
        <button
          type="button"
          onClick={onNewCheckIn}
          className="inline-flex min-h-[50px] w-full items-center justify-center rounded-xl bg-teal-700 px-8 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:w-auto"
        >
          New Check-In
        </button>
      </div>
    </div>
  );
}
