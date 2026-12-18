-- Digante Resorts (Mandarmoni) – Guest Check-In Database & Storage Migration
-- Run this script in the Supabase SQL Editor or via `supabase db push`.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Rooms Table
CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_number TEXT NOT NULL UNIQUE,
  default_adults INTEGER NOT NULL DEFAULT 1 CHECK (default_adults >= 0),
  default_children INTEGER NOT NULL DEFAULT 0 CHECK (default_children >= 0),
  total_capacity INTEGER CHECK (total_capacity IS NULL OR total_capacity >= 1),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT rooms_min_default_occupancy CHECK (default_adults + default_children >= 1)
);

CREATE INDEX IF NOT EXISTS idx_rooms_active_number
  ON public.rooms (is_active, room_number);

-- 2. Guest Check-Ins Table
CREATE TABLE IF NOT EXISTS public.guest_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  room_number TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  email TEXT,
  facebook TEXT,
  adults INTEGER NOT NULL CHECK (adults >= 0),
  children INTEGER NOT NULL CHECK (children >= 0),
  guest_type TEXT NOT NULL CHECK (guest_type IN ('Family', 'Friend')),
  checkin_date DATE NOT NULL,
  checkout_date DATE NOT NULL,
  identity_proof_path TEXT,
  address_proof_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT guest_checkins_min_heads CHECK (adults + children >= 1),
  CONSTRAINT guest_checkins_valid_stay_dates CHECK (checkout_date > checkin_date)
);

CREATE INDEX IF NOT EXISTS idx_guest_checkins_created_at
  ON public.guest_checkins (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_guest_checkins_room_id
  ON public.guest_checkins (room_id);

-- 3. Row Level Security (RLS)
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_checkins ENABLE ROW LEVEL SECURITY;

-- Allow anonymous frontend clients to read ONLY active rooms.
-- Anonymous INSERT, UPDATE, and DELETE on rooms remain denied by default.
DROP POLICY IF EXISTS "Allow anonymous read active rooms" ON public.rooms;
CREATE POLICY "Allow anonymous read active rooms"
  ON public.rooms
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- Do NOT grant SELECT, INSERT, UPDATE, or DELETE policies on guest_checkins
-- to anon/authenticated roles. Submissions are validated and inserted solely
-- by the `submit-checkin` Edge Function using the service role key.

-- 4. Private Storage Bucket for Guest Verification Documents
INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'guest-documents',
  'guest-documents',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- Ensure no public/anonymous policies exist on storage.objects for guest-documents.
-- Only service_role (inside the Edge Function) or authorized dashboard admins can access files.
DROP POLICY IF EXISTS "Allow public read guest documents" ON storage.objects;
DROP POLICY IF EXISTS "Allow anonymous upload guest documents" ON storage.objects;
