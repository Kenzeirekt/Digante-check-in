import {
  AlertCircle,
  Check,
  ChevronDown,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import type {Room} from '../types/checkin';

interface RoomSelectorProps {
  rooms: Room[];
  selectedRoomId: string;
  loading: boolean;
  error: string | null;
  fieldError?: string;
  onRetryLoad: () => void;
  onSelectRoom: (room: Room) => void;
}

export function RoomSelector({
  rooms,
  selectedRoomId,
  loading,
  error,
  fieldError,
  onRetryLoad,
  onSelectRoom,
}: RoomSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedRoom = useMemo(
    () => rooms.find((room) => room.id === selectedRoomId) ?? null,
    [rooms, selectedRoomId],
  );

  const filteredRooms = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return rooms;
    }
    return rooms.filter((room) =>
      room.room_number.toLowerCase().includes(query),
    );
  }, [rooms, searchQuery]);

  useEffect(() => {
    function handleOutsideInteraction(event: MouseEvent | TouchEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideInteraction);
    document.addEventListener('touchstart', handleOutsideInteraction);
    return () => {
      document.removeEventListener('mousedown', handleOutsideInteraction);
      document.removeEventListener('touchstart', handleOutsideInteraction);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setHighlightedIndex(0);
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  function getCapacityCount(room: Room): number {
    return room.total_capacity ?? room.default_adults + room.default_children;
  }

  function handleSelect(room: Room) {
    if (!room.is_active || room.isAvailable === false) return;
    onSelectRoom(room);
    setIsOpen(false);
    setSearchQuery('');
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (!isOpen) {
      if (
        event.key === 'Enter' ||
        event.key === ' ' ||
        event.key === 'ArrowDown'
      ) {
        event.preventDefault();
        if (!loading && !error && rooms.length > 0) {
          setIsOpen(true);
        }
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        filteredRooms.length === 0 ? 0 : (prev + 1) % filteredRooms.length,
      );
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        filteredRooms.length === 0
          ? 0
          : (prev - 1 + filteredRooms.length) % filteredRooms.length,
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = filteredRooms[highlightedIndex];
      if (target && target.is_active && target.isAvailable !== false) {
        handleSelect(target);
      }
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor="room-selector-trigger"
        className="mb-1.5 block text-sm font-semibold text-ink-900"
      >
        Select Room Number <span className="text-danger-700">*</span>
      </label>

      {loading ? (
        <div
          className="flex min-h-[48px] items-center justify-between rounded-xl border border-sand-200 bg-sand-100/60 px-4 py-3 text-sm text-ink-600"
          role="status"
          aria-live="polite"
        >
          <span>Loading available rooms...</span>
          <RefreshCw
            className="h-4 w-4 animate-spin text-teal-700"
            aria-hidden="true"
          />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div className="flex-1">
              <p className="font-medium">{error}</p>
              <button
                type="button"
                onClick={onRetryLoad}
                className="mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-danger-200 bg-white px-3.5 py-2 text-xs font-semibold text-danger-700 transition-colors hover:bg-danger-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry Loading Rooms
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <button
            id="room-selector-trigger"
            type="button"
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? 'roomId-error' : undefined}
            onClick={() => setIsOpen((prev) => !prev)}
            onKeyDown={handleKeyDown}
            className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border bg-white px-4 py-2.5 text-left text-base transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              fieldError
                ? 'border-danger-700 ring-1 ring-danger-700/20'
                : isOpen
                  ? 'border-teal-700 ring-2 ring-teal-700/15'
                  : 'border-sand-300 hover:border-teal-700/60'
            }`}
          >
            {selectedRoom ? (
              <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                <span className="truncate font-semibold text-ink-900 tabular-nums">
                  Room {selectedRoom.room_number}
                </span>
                <span className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded-md bg-sand-100 px-2 py-1 font-medium text-teal-800 tabular-nums">Default: {selectedRoom.default_adults} adults · {selectedRoom.default_children} children</span>
                  <span className="rounded-md bg-sand-100 px-2 py-1 font-medium text-ink-700 tabular-nums">Capacity: {getCapacityCount(selectedRoom)}</span>
                  <span className="rounded-md bg-sand-100 px-2 py-1 font-medium text-ink-700 tabular-nums">Fixed cots: {selectedRoom.fixed_cots ?? 0}</span>
                  <span className="rounded-md bg-sand-100 px-2 py-1 font-medium text-ink-700 tabular-nums">Extra beds possible: {selectedRoom.possible_extra_beds ?? 0}</span>
                </span>
              </span>
            ) : (
              <span className="text-ink-400">
                Choose a room number...
              </span>
            )}
            <ChevronDown
              className={`h-5 w-5 shrink-0 text-ink-600 transition-transform duration-150 ${
                isOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {isOpen && (
            <div
              className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-xl border border-sand-200 bg-white shadow-lg"
              onKeyDown={handleKeyDown}
            >
              <div className="border-b border-sand-200 bg-sand-50 p-2.5">
                <div className="relative flex items-center">
                  <Search
                    className="pointer-events-none absolute left-3 h-4 w-4 text-ink-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setHighlightedIndex(0);
                    }}
                    placeholder="Search room number..."
                    aria-label="Search room number"
                    className="min-h-[44px] w-full rounded-lg border border-sand-200 bg-white py-2 pl-9 pr-9 text-base text-ink-900 placeholder:text-ink-400 focus:border-teal-700 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear room search"
                      className="absolute right-1.5 flex h-9 w-9 items-center justify-center rounded-md text-ink-400 hover:bg-sand-100 hover:text-ink-900"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <ul
                role="listbox"
                aria-label="All rooms and their availability"
                className="max-h-64 overflow-y-auto py-1"
              >
                {filteredRooms.length === 0 ? (
                  <li className="px-4 py-6 text-center text-sm text-ink-600">
                    No rooms match &ldquo;{searchQuery.trim()}&rdquo;.
                  </li>
                ) : (
                  filteredRooms.map((room, index) => {
                    const isSelected = room.id === selectedRoomId;
                    const isHighlighted = index === highlightedIndex;
                    const capacity = getCapacityCount(room);
                    const unavailable = !room.is_active || room.isAvailable === false;

                    return (
                      <li
                        key={room.id}
                        role="option"
                        aria-selected={isSelected}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelect(room)}
                          onMouseEnter={() => setHighlightedIndex(index)}
                          disabled={unavailable}
                          title={room.unavailableReason}
                          className={`flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:bg-sand-100 disabled:text-ink-400 ${
                            isSelected
                              ? 'bg-teal-700/10 text-teal-800'
                              : isHighlighted
                                ? 'bg-sand-100 text-ink-900'
                                : 'text-ink-900 hover:bg-sand-100/70'
                          } ${unavailable ? 'opacity-60' : ''}`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                              {isSelected && (
                                <Check
                                  className="h-4 w-4 text-teal-700"
                                  aria-hidden="true"
                                />
                              )}
                            </span>
                            <span className="font-semibold tabular-nums">
                              Room {room.room_number}
                            </span>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 text-xs tabular-nums">
                            <span className="rounded-md bg-sand-100 px-2 py-1 font-medium text-teal-800">Default: {room.default_adults}A · {room.default_children}C</span>
                            <span className="rounded-md bg-sand-100 px-2 py-1 font-medium text-ink-700">Capacity: {capacity}</span>
                            <span className="rounded-md bg-sand-100 px-2 py-1 font-medium text-ink-700">Cots: {room.fixed_cots ?? 0}</span>
                            <span className="rounded-md bg-sand-100 px-2 py-1 font-medium text-ink-700">Extra: {room.possible_extra_beds ?? 0}</span>
                            {unavailable ? <span className="rounded-md bg-sand-200 px-2 py-1 font-semibold text-ink-500">{room.unavailableReason?.toLowerCase().includes('booked') ? 'Booked for dates' : 'Unavailable'}</span> : <span className="rounded-md bg-teal-50 px-2 py-1 font-semibold text-teal-800">Available</span>}
                          </div>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          )}
        </>
      )}

      {fieldError && (
        <p
          id="roomId-error"
          role="alert"
          className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger-700"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{fieldError}</span>
        </p>
      )}
    </div>
  );
}
