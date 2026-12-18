export function Header() {
  return (
    <header className="border-b border-sand-200 bg-white">
      <div className="mx-auto max-w-3xl px-4 py-5 sm:px-8 sm:py-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-wide text-teal-800 sm:text-3xl">
              DIGANTE RESORTS
            </h1>
            <p className="mt-0.5 text-sm font-medium text-ink-600">
              Guest Check-In
            </p>
          </div>
          <p className="text-xs text-ink-400 sm:text-right">
            Mandarmoni, West Bengal
          </p>
        </div>
      </div>
    </header>
  );
}
