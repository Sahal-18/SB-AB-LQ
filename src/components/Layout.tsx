import { useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import '../pages/queue.css'
import SyncStatus from './SyncStatus'
import Settings from '../pages/Settings'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="sb-app">
      <header className="sb-header">
        <a className="sb-logo" href="/">SlotBook</a>
        <SyncStatus />
        <nav aria-label="Main">
          <a href="/">Home</a>
          <a href="/?view=login">Sign in</a>
        </nav>
      </header>
      <div className="sb-body">{view === 'settings' ? <Settings /> : children}</div>
      <footer className="sb-footer">SlotBook. Book your slot and arrive just in time.</footer>
    </div>
  )
}