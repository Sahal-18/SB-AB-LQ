import { supabase } from '../lib/supabase'
import Admin from './Admin'
import './admin.css'

export default function AdminLayout({ name }: { name: string }) {
  return (
    <div className="admin">
      <header className="admin-bar">
        <strong>SlotBook Admin</strong>
        <span>{name}</span>
        <button onClick={() => void supabase.auth.signOut()}>Sign out</button>
      </header>
      <div className="admin-body">
        <Admin />
      </div>
    </div>
  )
}