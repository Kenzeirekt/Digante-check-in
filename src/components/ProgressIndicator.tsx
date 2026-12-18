import {ArrowRight, Check} from 'lucide-react';
import type {FormStep} from '../types/checkin';

interface ProgressIndicatorProps {
  currentStep: FormStep;
}

export function ProgressIndicator({currentStep}: ProgressIndicatorProps) {
  if (currentStep === 'success') {
    return null;
  }

  const isStep1 = currentStep === 1;
  const isStep2 = currentStep === 2;

  return (
    <nav
      aria-label="Check-in progress"
      className="border-b border-sand-200 bg-sand-100/70"
    >
      <div className="mx-auto max-w-3xl px-4 py-3.5 sm:px-8">
        <ol className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-xs font-medium sm:gap-x-3 sm:text-sm">
          <li
            className="flex items-center gap-2"
            aria-current={isStep1 ? 'step' : undefined}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors ${
                isStep1
                  ? 'bg-teal-700 text-white'
                  : 'bg-teal-700/15 text-teal-800'
              }`}
            >
              {isStep2 ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                '1'
              )}
            </span>
            <span
              className={
                isStep1 ? 'font-semibold text-teal-800' : 'text-ink-600'
              }
            >
              Step 1 – Guest Details
            </span>
          </li>

          <li aria-hidden="true" className="text-ink-400">
            <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </li>

          <li
            className="flex items-center gap-2"
            aria-current={isStep2 ? 'step' : undefined}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors ${
                isStep2
                  ? 'bg-teal-700 text-white'
                  : 'border border-sand-300 bg-white text-ink-600'
              }`}
            >
              2
            </span>
            <span
              className={
                isStep2 ? 'font-semibold text-teal-800' : 'text-ink-600'
              }
            >
              Step 2 – Documents
            </span>
          </li>
        </ol>
      </div>
    </nav>
  );
}
