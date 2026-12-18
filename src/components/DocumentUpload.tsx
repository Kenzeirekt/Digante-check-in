import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Lock,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {useRef} from 'react';
import {formatFileSize, validateDocumentFile} from '../lib/validation';
import type {
  DocumentsState,
  FieldErrorKey,
  FieldErrors,
} from '../types/checkin';

interface DocumentUploadProps {
  documents: DocumentsState;
  errors: FieldErrors;
  isSubmitting: boolean;
  submitError: string | null;
  onSelectDocument: (
    docKey: 'identityProof' | 'addressProof',
    file: File,
  ) => void;
  onRemoveDocument: (docKey: 'identityProof' | 'addressProof') => void;
  onSetDocumentError: (
    docKey: 'identityProof' | 'addressProof',
    message: string | undefined,
  ) => void;
  onClearError: (...keys: FieldErrorKey[]) => void;
  onBack: () => void;
  onSubmit: () => void;
}

interface DocumentCardConfig {
  key: 'identityProof' | 'addressProof';
  title: string;
  acceptedDocs: string;
}

const DOCUMENT_CARDS: DocumentCardConfig[] = [
  {
    key: 'identityProof',
    title: 'Identity Proof',
    acceptedDocs:
      'Aadhaar Card, Driving Licence, Voter ID, or other Government-issued Identity Card',
  },
  {
    key: 'addressProof',
    title: 'Address Proof',
    acceptedDocs:
      'Aadhaar Card, Driving Licence, Voter ID, or other valid address proof',
  },
];

export function DocumentUpload({
  documents,
  errors,
  isSubmitting,
  submitError,
  onSelectDocument,
  onRemoveDocument,
  onSetDocumentError,
  onClearError,
  onBack,
  onSubmit,
}: DocumentUploadProps) {
  const cameraRefs = {
    identityProof: useRef<HTMLInputElement>(null),
    addressProof: useRef<HTMLInputElement>(null),
  };
  const galleryRefs = {
    identityProof: useRef<HTMLInputElement>(null),
    addressProof: useRef<HTMLInputElement>(null),
  };

  function handleFileInputChange(
    docKey: 'identityProof' | 'addressProof',
    label: string,
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';

    if (!file) {
      return;
    }

    const validationError = validateDocumentFile(file, label);
    if (validationError) {
      onSetDocumentError(docKey, validationError);
      return;
    }

    onClearError(docKey);
    onSelectDocument(docKey, file);
  }

  function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form onSubmit={handleFormSubmit} noValidate className="space-y-6">
      <div className="border-b border-sand-200 pb-4">
        <h2 className="font-display text-2xl font-semibold text-ink-900 sm:text-[28px]">
          Guest Verification
        </h2>
        <p className="mt-1 text-sm text-ink-600">
          Please provide both identity proof and address proof images to complete guest verification.
        </p>
      </div>

      {/* Privacy & consent notice */}
      <div className="flex items-start gap-3 rounded-xl border border-sand-200 bg-sand-50 px-4 py-3 text-xs leading-relaxed text-ink-600">
        <Lock
          className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
          aria-hidden="true"
        />
        <p>
          Document images are encrypted in transit and stored privately for
          Digante Resorts registration only. Accepted formats: JPG, PNG, or WebP
          up to 5 MB each.
        </p>
      </div>

      {/* Two independent document upload sections */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {DOCUMENT_CARDS.map((card) => {
          const selection = documents[card.key];
          const errorMessage = errors[card.key];
          const hasFile = Boolean(selection.file && selection.previewUrl);

          return (
            <section
              key={card.key}
              aria-labelledby={`${card.key}-heading`}
              className={`flex flex-col rounded-2xl border bg-white p-4 sm:p-5 ${
                errorMessage
                  ? 'border-danger-700 ring-1 ring-danger-700/15'
                  : 'border-sand-200'
              }`}
            >
              <div className="mb-3">
                <div className="flex items-center justify-between gap-2">
                  <h3
                    id={`${card.key}-heading`}
                    className="text-base font-semibold text-ink-900"
                  >
                    {card.title}{' '}
                    <span className="text-danger-700 text-xs font-semibold">*</span>
                  </h3>
                  {hasFile && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Ready
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-600">
                  {card.acceptedDocs}
                </p>
              </div>

              {/* Hidden file inputs: mobile camera capture + standard gallery/file fallback */}
              <input
                ref={cameraRefs[card.key]}
                type="file"
                accept="image/*"
                capture="environment"
                disabled={isSubmitting}
                onChange={(e) =>
                  handleFileInputChange(card.key, card.title, e)
                }
                aria-label={`Take photo of ${card.title}`}
                className="sr-only"
              />
              <input
                ref={galleryRefs[card.key]}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                disabled={isSubmitting}
                onChange={(e) =>
                  handleFileInputChange(card.key, card.title, e)
                }
                aria-label={`Choose file for ${card.title}`}
                className="sr-only"
              />

              {hasFile && selection.file && selection.previewUrl ? (
                <div className="flex flex-1 flex-col justify-between gap-3">
                  <div className="overflow-hidden rounded-xl border border-sand-200 bg-sand-50">
                    <div className="flex h-48 w-full items-center justify-center p-2">
                      <img
                        src={selection.previewUrl}
                        alt={`${card.title} preview`}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full rounded-lg object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-sand-200 bg-white px-3 py-2 text-xs">
                      <span className="truncate font-medium text-ink-900">
                        {selection.file.name}
                      </span>
                      <span className="shrink-0 text-ink-400 tabular-nums">
                        {formatFileSize(selection.file.size)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => galleryRefs[card.key].current?.click()}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs font-semibold text-ink-900 transition-colors hover:bg-sand-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-700"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Replace</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        onRemoveDocument(card.key);
                        onClearError(card.key);
                      }}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 text-xs font-semibold text-danger-700 transition-colors hover:bg-danger-200/40 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-1 flex-col justify-between gap-3 rounded-xl border border-dashed border-sand-300 bg-sand-50/70 p-4">
                  <p className="text-center text-xs text-ink-600">
                    Capture a clear photo or choose an image from your device.
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => cameraRefs[card.key].current?.click()}
                      className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-teal-700/30 bg-white px-3 py-2.5 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-700/5 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-700"
                    >
                      <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Take Photo</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => galleryRefs[card.key].current?.click()}
                      className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-sand-300 bg-white px-3 py-2.5 text-sm font-semibold text-ink-900 transition-colors hover:bg-sand-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-700"
                    >
                      <ImagePlus
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Choose File</span>
                    </button>
                  </div>
                </div>
              )}

              {errorMessage && (
                <p
                  role="alert"
                  className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-danger-700"
                >
                  <AlertCircle
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{errorMessage}</span>
                </p>
              )}
            </section>
          );
        })}
      </div>

      {/* Submission error banner (preserves all entered data for immediate retry) */}
      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">Unable to complete check-in</p>
            <p className="mt-0.5 text-xs leading-relaxed">{submitError}</p>
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onBack}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl border border-sand-300 bg-white px-6 py-3 text-base font-semibold text-ink-900 transition-colors hover:bg-sand-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:w-auto sm:min-w-[140px]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        <button
          type="submit"
          disabled={isSubmitting || !documents.identityProof.file || !documents.addressProof.file}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:w-auto sm:min-w-[220px]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Submitting Check-In...</span>
            </>
          ) : (
            <span>Submit Check-In</span>
          )}
        </button>
      </div>
    </form>
  );
}
