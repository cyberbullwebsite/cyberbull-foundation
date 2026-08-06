-- SQL migration for Supabase Storage RLS policies on the `media` bucket

ALTER TABLE IF EXISTS storage.objects
ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS public_media_select
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'media');

CREATE POLICY IF NOT EXISTS authenticated_media_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'media'
    AND auth.role() = 'authenticated'
  );

CREATE POLICY IF NOT EXISTS authenticated_media_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'media'
    AND auth.uid() = COALESCE(owner::text, metadata ->> 'owner')
  )
  WITH CHECK (
    bucket_id = 'media'
    AND auth.uid() = COALESCE(owner::text, metadata ->> 'owner')
  );

CREATE POLICY IF NOT EXISTS authenticated_media_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'media'
    AND auth.uid() = COALESCE(owner::text, metadata ->> 'owner')
  );
