import { useEffect, useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import Businesses from './pages/Businesses.jsx'
import Queue from './pages/Queue.jsx'
import Staff from './pages/Staff.jsx'
import Settings from './pages/Settings.jsx'

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

export default function App() {
  const online = useOnline()
  return (
    <div className="app">
      <header>
        <strong>SlotBook</strong>
        {!online && <span className="badge">Offline</span>}
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Businesses />} />
          <Route path="/queue" element={<Queue />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
      <nav>
        <NavLink to="/">Book</NavLink>
        <NavLink to="/queue">Queue</NavLink>
        <NavLink to="/staff">Staff</NavLink>
        <NavLink to="/settings">Settings</NavLink>
      </nav>
    </div>
  )
}
