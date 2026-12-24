import type { ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import '../pages/queue.css'
import SyncStatus from './SyncStatus'
import Settings from '../pages/Settings'
import PendingSync from '../booking/PendingSync'

export default function Layout({ children, name }: { children: ReactNode; name?: string }) {
  const view = new URLSearchParams(window.location.search).get('view')

  async function signOut() {
    await supabase.auth.signOut()
    window.location.assign('/?view=login')
  }

  return (
    <div className="sb-app">
      <header className="sb-header">
        <a className="sb-logo" href="/">SlotBook</a>
        <SyncStatus />
        <nav aria-label="Main">
          <a href="/">Home</a>
          <a href="/?view=settings">Settings</a>
          {name && <span>Hi, {name}</span>}
          <button type="button" onClick={signOut}>Sign out</button>
        </nav>
      </header>
      <PendingSync />
      <div className="sb-body">{view === 'settings' ? <Settings /> : children}</div>
      <footer className="sb-footer">SlotBook. Book your slot and arrive just in time.</footer>
    </div>
  )
}