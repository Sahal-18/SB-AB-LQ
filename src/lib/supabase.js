import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// null until the env vars are set, so the first deploy still loads
export const supabase = url && key ? createClient(url, key) : null
