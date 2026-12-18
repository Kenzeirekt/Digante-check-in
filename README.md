# Digante Resorts – Guest Check-In Application

A clean, mobile-friendly two-step guest check-in web application built for **Digante Resorts, Mandarmoni, West Bengal, India** using React, TypeScript, Vite, Tailwind CSS, and Supabase (PostgreSQL, Private Storage, and Edge Functions).

---

## Architecture & Security Overview

- **Step 1 – Guest Details**: Fetches active rooms directly from the Supabase `rooms` table in ascending order, populates default `Adults` and `Children` counts (while keeping them freely editable), and validates Indian/international phone numbers, optional email/Facebook fields, party counts, guest type (`Family` / `Friend`), and check-in/check-out dates.
- **Step 2 – Guest Verification Documents**: Captures mandatory **Identity Proof** and **Address Proof** images using either a mobile device camera or file/gallery picker, previews images locally, and submits the complete form to a secure Supabase Edge Function (`submit-checkin`).
- **Privacy & Row Level Security**:
  - Only `VITE_SUPABASE_URL` and the public `VITE_SUPABASE_ANON_KEY` are used in the frontend.
  - Anonymous users can only `SELECT` active rooms (`is_active = true`) from `rooms`.
  - Anonymous users cannot read or write `guest_checkins` directly, and cannot access the private `guest-documents` Storage bucket.
  - The `submit-checkin` Edge Function validates all inputs and image magic bytes server-side, uploads documents to `guest-documents/{checkin_id}/identity-proof.<ext>` and `guest-documents/{checkin_id}/address-proof.<ext>`, and inserts the guest record with automatic storage cleanup if insertion fails.

---

## Supabase Setup Instructions

### 1. Create a Supabase Project

1. Sign in to [Supabase](https://supabase.com) and create a new project.
2. Note your **Project Reference ID**, **Project URL**, and **Publishable / Anon Key** under **Project Settings → API**.

### 2. Run the Database & Storage Migration

Open **SQL Editor** in your Supabase Dashboard and execute the contents of:

```
supabase/migrations/001_init_checkin_schema.sql
```

This creates:
- `public.rooms` (with `is_active` read-only RLS policy for `anon`)
- `public.guest_checkins` (RLS enabled, locked down to server-side service role)
- Private storage bucket `guest-documents` (`public = false`, 5 MB file limit, JPG/PNG/WebP allowed)

### 3. Populate Resort Rooms

Run `supabase/seed.sql` (or insert your actual resort rooms) in the **SQL Editor**:

```sql
INSERT INTO public.rooms (room_number, default_adults, default_children, total_capacity, is_active)
VALUES
  ('147', 3, 0, 3, true),
  ('148', 2, 1, 3, true),
  ('201', 2, 2, 4, true)
ON CONFLICT (room_number) DO NOTHING;
```

### 4. Deploy the `submit-checkin` Edge Function

Install the [Supabase CLI](https://supabase.com/docs/guides/cli), link your project, and deploy the Edge Function:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase functions deploy submit-checkin --no-verify-jwt
```

> Supabase automatically injects `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` into deployed Edge Functions—never add the service role key to your frontend `.env` file.
> `--no-verify-jwt` ensures the Edge Function works seamlessly with both legacy `anon` JWT keys and newer `sb_publishable_...` keys while still accepting anonymous guest submissions securely.

---

## Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Supabase credentials:
   ```bash
   cp .env.example .env
   ```
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-publishable-or-anon-key
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser (or via mobile device on the same network).

---

## Building & Deploying the Frontend

Build the production bundle:

```bash
npm run build
```

Deploy the `dist/` output to Vercel, Netlify, Cloudflare Pages, or any static host, configuring `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your hosting provider's environment settings.

---

## Verification Checklist

1. Select a room from the searchable dropdown and verify `Adults` and `Children` autofill with the database defaults.
2. Manually edit `Adults` and `Children` (verify negative values are blocked and total `< 1` triggers validation).
3. Attempt to click **Next** with missing required fields, invalid phone number, invalid email, or a check-out date `<=` check-in date and verify inline errors block navigation.
4. Advance to Step 2, click **Back**, and verify all Step 1 entries are preserved.
5. Test uploading, previewing, replacing, and removing Identity Proof and Address Proof independently; also submit with neither image and with only one image.
6. Submit the check-in and verify:
   - Duplicate clicks are blocked while submitting.
   - Images appear in Supabase Storage under `guest-documents/{checkin_id}/`.
   - The new row appears in `public.guest_checkins` with matching `room_id`, `room_number`, and document paths.
   - The confirmation screen appears and **New Check-In** resets the form cleanly.


## Admin Dashboard

The public check-in page includes an **Admin Login** entry point. Admin sign-in uses Supabase Auth email/password; there is no public registration form or shared password embedded in the frontend.

### Provision the unified admin account

1. In Supabase Dashboard, open **Authentication → Users** and create one email/password account for the resort admins. Share those credentials only through your internal secure channel.
2. In **SQL Editor**, promote that exact account to admin using its Auth user UUID:
   ```sql
   UPDATE auth.users
   SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb)
     || '{"role":"admin"}'::jsonb
   WHERE id = '<AUTH_USER_UUID>';
   ```
3. Sign out and sign in again so the refreshed session token contains the admin role claim.

Only the server-controlled `app_metadata.role = admin` claim is accepted. User-editable metadata is not used for authorization. Database RLS and private Storage policies independently enforce access even if someone bypasses the UI.

### Admin features

- Browse submitted guest check-ins and contact/stay details.
- Preview and download each private identity/address proof using short-lived signed links.
- Export all submitted fields to an Excel-compatible CSV. The export also contains 24-hour signed links to the proof images; use the dashboard for secure preview/download after those links expire.

Keep the admin credentials private and use a strong unique password. Do not put passwords or Supabase service-role keys in frontend code or Vercel `VITE_*` variables.
