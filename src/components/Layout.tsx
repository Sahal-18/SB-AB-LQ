import { useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import '../pages/queue.css'
import SyncStatus from './SyncStatus'
import Settings from '../pages/Settings'
import PendingSync from '../booking/PendingSync'
import TurnAlert from '../booking/TurnAlert'
import ProfileMenu from './ProfileMenu'
import { useBookingReminders } from '../booking/useBookingReminders'
import { useDelayNotice } from '../lib/useDelayNotice'




export default function Layout({ children, name }: { children: ReactNode; name?: string }) {
  const view = new URLSearchParams(window.location.search).get('view')
  const [signedIn, setSignedIn] = useState(false)
  useBookingReminders()
  const delays = useDelayNotice()

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, session) => setSignedIn(!!session))
    return () => data.subscription.unsubscribe()
  }, [])

  {Object.values(delays).some(m => m > 0) && (
    <p role="status">Your booking is running about {Math.max(...Object.values(delays))} min late.</p>
  )}

  return (
    <div className="sb-app">
      <header className="sb-header">
        <a className="sb-logo" href="/">SlotBook</a>
        <SyncStatus />
        
        <nav aria-label="Main">
          {name && <span>Hi, {name}</span>}
          {signedIn && <a href="/?view=login&tab=bookings">My bookings</a>}
          <a href="/?view=settings">Settings</a>
          {signedIn ? <ProfileMenu /> : <a href="/?view=login">Sign in</a>}
        </nav>
      </header>
      <PendingSync />
      {signedIn && <TurnAlert />}
      <div className="sb-body">{view === 'settings' ? <Settings /> : children}</div>
      <footer className="sb-footer">SlotBook. Book your slot and arrive just in time.</footer>
    </div>
  )
}