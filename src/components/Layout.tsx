import { useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import '../pages/queue.css'
import SyncStatus from './SyncStatus'
import Settings from '../pages/Settings'
import PendingSync from '../booking/PendingSync'

export default function Layout({ children }: { children: ReactNode }) {
  const view = new URLSearchParams(window.location.search).get('view')
  const [signedIn, setSignedIn] = useState(false)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, session) => setSignedIn(!!session))
    return () => data.subscription.unsubscribe()
  }, [])

  return (
    <div className="sb-app">
      <header className="sb-header">
         <PendingSync />
        <a className="sb-logo" href="/">SlotBook</a>
        <SyncStatus />
        <nav aria-label="Main">
          <a href="/">Home</a>
          <a href="/?view=settings">Settings</a>
          {signedIn ? (
            <button type="button" onClick={() => void supabase.auth.signOut()}>Sign out</button>
          ) : (
            <a href="/?view=login">Sign in</a>
          )}
        </nav>
      </header>
      <div className="sb-body">{view === 'settings' ? <Settings /> : children}</div>
      <footer className="sb-footer">SlotBook. Book your slot and arrive just in time.</footer>
    </div>
  )
}