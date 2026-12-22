# Digante Resorts – Guest Check-In Application

A clean, mobile-friendly two-step guest check-in web application built for **Digante Resorts, Mandarmoni, West Bengal, India** using React, TypeScript, Vite, Tailwind CSS, and Supabase (PostgreSQL, Private Storage, and Edge Functions).

---

## Architecture & Security Overview

- **Step 1 – Guest Details**: Fetches active rooms directly from the Supabase `rooms` table in ascending order, populates default `Adults` and `Children` counts (while keeping them freely editable), and validates Indian/international phone numbers, optional email/Facebook fields, party counts, guest type (`Family` / `Friend`), and check-in/check-out dates.
- **Step 2 – Guest Verification Documents**: Captures mandatory **Identity Proof** and **Address Proof** images using either a mobile device camera or file/gallery picker, previews images locally, and submits the complete form to a secure Supabase Edge Function (`submit-checkin`).
- **Privacy & Row Level Security**:
  - Only `VITE_SUPABASE_URL` and the public `VITE_SUPABASE_ANON_KEY` are used in the frontend.
  - Unauthenticated visitors cannot submit check-ins. Guests, staff, and admins must sign in; guests can read only records linked to their own account, while staff/admin roles can read resort-wide records under RLS.
  - The JWT-protected `submit-checkin` Edge Function validates the signed-in account, all inputs, and image magic bytes server-side, uploads documents to `guest-documents/{checkin_id}/identity-proof.<ext>` and `guest-documents/{checkin_id}/address-proof.<ext>`, and inserts the guest record with automatic storage cleanup if insertion fails.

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

### 4. Deploy the Edge Functions

Install the [Supabase CLI](https://supabase.com/docs/guides/cli), link your project, and deploy the Edge Function:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase functions deploy submit-checkin
supabase functions deploy invite-staff
```

> Supabase automatically injects `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` into deployed Edge Functions—never add the service role key to your frontend `.env` file.
> `submit-checkin` requires a valid Supabase user JWT. `invite-staff` also verifies the caller's JWT and separately checks the server-controlled admin role.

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


## Account Portal & Role-Based Access

The front page now requires sign-in.

- **Guests** can create an account with their name, phone, email, and password. Email confirmation is required when enabled in Supabase Auth. Guests can submit check-ins and view only their own check-in history.
- **Staff** cannot self-register. An administrator sends an invitation from the staff dashboard; the staff member follows the email link and sets a password.
- **Admins** retain resort-wide dashboard access and can invite staff.
- Password recovery uses Supabase's reset email flow. The UI reveals the forgot-password action after three failed sign-in attempts; Supabase Auth still enforces its own rate limits.
- Authorization uses server-controlled `app_metadata.role` values (`guest`, `staff`, `admin`). User-editable metadata is never used for permissions.
- `public.profiles` stores basic account contact information. `guest_checkins.user_id` associates guest-submitted records with their owner; `created_by` records the signed-in actor for staff submissions.
- `submit-checkin` is deployed with JWT verification enabled. `invite-staff` is an admin-only Edge Function.

### Required Supabase Auth URL configuration

In **Authentication → URL Configuration**, set the production Site URL to:

`https://digante-check-in.vercel.app`

Add that same URL to the allowed Redirect URLs. If you use a separate preview domain for testing, add it explicitly too.

### Staff account provisioning

Sign in as an administrator and use **Invite staff** in the dashboard. Staff receive an invitation email and set their own password through the invitation link. Public sign-up always creates a guest account; a browser user cannot choose their own staff/admin role.

### Admin account

The existing resort admin remains identified by its server-controlled `app_metadata.role = admin` claim. Promote or demote accounts only from a trusted admin environment or the Supabase dashboard. Never put passwords or Supabase service-role keys in frontend code or Vercel `VITE_*` variables.
