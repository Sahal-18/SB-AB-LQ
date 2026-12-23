import { supabase } from './supabase'

export async function signOut() {
  await supabase.auth.signOut()
  location.assign('/?view=login')
}