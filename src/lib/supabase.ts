import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing required Supabase environment variables: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
})

export function getSupabasePublicUrl(path: string) {
  return `${supabaseUrl}/storage/v1/object/public/media/${path.replace(/^\//, '')}`
}

export async function uploadToSupabaseStorage(file: File, bucket: string, path: string) {
  const { data, error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  })

  if (error) throw error
  if (!data?.path) throw new Error('Supabase upload did not return a storage path.')

  return {
    path: data.path,
    publicUrl: getSupabasePublicUrl(data.path),
  }
}

export async function deleteFromSupabaseStorage(bucket: string, path: string) {
  const { error } = await supabase.storage.from(bucket).remove([path])
  if (error) throw error
}
