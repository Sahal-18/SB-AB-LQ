import type { ReactNode } from 'react'
import '../pages/queue.css'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="sb-app">
      <header className="sb-header">
        <a className="sb-logo" href="/">SlotBook</a>
        <nav aria-label="Main">
          <a href="/">Home</a>
          <a href="/?view=login">Sign in</a>
        </nav>
      </header>
      <div className="sb-body">{children}</div>
      <footer className="sb-footer">SlotBook. Book your slot and arrive just in time.</footer>
    </div>
  )
}