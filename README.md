# CyberBull Authentication Foundation

Production-grade authentication foundation for CyberBull.

## Stack

- React + Vite + TypeScript
- Firebase Authentication v11 modular SDK
- Cloud Firestore
- Supabase Storage for image and file uploads
- React Router
- Tailwind CSS
- Framer Motion

## Included

- Smartschool-inspired but original auth card
- Login, registration, owner login, forgot password
- Firebase auth persistence
- Firestore user creation and settings architecture
- Protected routes
- Placeholder dashboard, profile, settings, admin shells
- Localization scaffold for Dutch and English
- Security rules
- Responsive UI

## Setup

1. Copy `.env.example` to `.env`
2. Configure Firebase values for Auth/Firestore as before
3. Add your Supabase project URL and anon key for storage uploads
4. Install dependencies
5. Run `npm run dev`
6. Build with `npm run build`

## Supabase Storage

- Firebase Authentication, Firestore, and Firebase Hosting remain unchanged.
- Supabase Storage is used only for profile pictures and post media.
- Create a public bucket named `media` in your Supabase project.
- File upload paths used by the app:
  - `media/profile-pictures/{uid}/{timestamp}-{filename}`
  - `media/posts/{postId}/{timestamp}-{index}-{filename}`
- Apply the SQL migration file at `supabase/migrations/20260806_150000_media_storage_policies.sql`.
- To run the migration:
  - With Supabase CLI: `supabase db push --file supabase/migrations/20260806_150000_media_storage_policies.sql`
  - Or paste the SQL into the Supabase SQL editor and execute it against your project.
- Required environment variables:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

## Firestore docs

- `settings/global`
- `settings/auth`
- `settings/ui`
- `settings/featureFlags`
- `users/{uid}`
