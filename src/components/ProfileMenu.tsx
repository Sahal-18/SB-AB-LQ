import { useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { enableReminders } from '../lib/push'

const box: CSSProperties = { border: 0, borderRadius: '1rem', padding: '1.5rem', width: 'min(90vw, 24rem)', color: '#14231d' }
const field: CSSProperties = { display: 'block', boxSizing: 'border-box', width: '100%', minHeight: 44, margin: '.25rem 0 .9rem', padding: '0 .75rem', border: '1px solid #c9dcd3', borderRadius: '.6rem', font: 'inherit' }
const main: CSSProperties = { minHeight: 44, width: '100%', border: '1px solid #0f5c46', borderRadius: '.6rem', background: '#0f5c46', color: '#fff', font: 'inherit', cursor: 'pointer', marginBottom: '.5rem' }
const plain: CSSProperties = { ...main, background: '#fff', color: '#0f5c46' }

export default function ProfileMenu() {
  const menu = useRef<HTMLDialogElement>(null)
  const editor = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [oldEmail, setOldEmail] = useState('')
  const [password, setPassword] = useState('')
  const [current, setCurrent] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const [reminder, setReminder] = useState('')

  async function edit() {
    menu.current?.close()
    setMessage('')
    setPassword('')
    setCurrent('')
    const { data } = await supabase.auth.getSession()
    const user = data.session?.user
    if (!user) return
    const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).single()
    setName(profile?.full_name ?? '')
    setEmail(user.email ?? '')
    setOldEmail(user.email ?? '')
    editor.current?.showModal()
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(await update())
    setBusy(false)
  }
  

  async function update() {
    const changes: { email?: string; password?: string } = {}
    if (email !== oldEmail) changes.email = email
    if (password) changes.password = password

    // changing email or password needs the current password
    if (changes.email || changes.password) {
      const { error } = await supabase.auth.signInWithPassword({ email: oldEmail, password: current })
      if (error) return 'Current password is wrong.'
    }
    const saved = await supabase.rpc('set_my_name', { new_name: name.trim() })
    if (saved.error) return `Could not save your name: ${saved.error.message}`
    if (changes.email || changes.password) {
      const { error } = await supabase.auth.updateUser(changes)
      if (error) return error.message
    }
    setPassword('')
    setCurrent('')
    return changes.email ? 'Saved. Check your email to confirm the new address.' : 'Saved.'
  }

  async function signOut() {
    await supabase.auth.signOut()
    window.location.assign('/?view=login')
  }

  return (
    <>
      <button type="button" aria-label="Profile menu" onClick={() => menu.current?.showModal()}
        style={{ display: 'grid', placeItems: 'center', width: 44, height: 44, padding: 0, borderRadius: '50%', border: '1px solid #ffffff80', background: 'transparent', color: '#fff', cursor: 'pointer' }}>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
        </svg>
      </button>

      <dialog ref={menu} aria-label="Profile"
        style={{ ...box, position: 'fixed', inset: '76px 16px auto auto', margin: 0, width: '15rem', padding: '1rem', boxShadow: '0 10px 30px #0004' }}>
        <button type="button" style={plain} onClick={() => void edit()}>Edit profile</button>
        <button type="button" onClick={async () => setReminder(await enableReminders())}
  style={{ ...plain, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '.5rem' }}>
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8M10 21h4" />
  </svg>
  Turn on reminders
</button>
        <p role="status">{reminder}</p>
        <button type="button" style={main} onClick={() => void signOut()}>Sign out</button>
        <button type="button" style={{ ...plain, border: 0 }} onClick={() => menu.current?.close()}>Close</button>
      </dialog>

      <dialog ref={editor} style={{ ...box, margin: 'auto' }} aria-label="Edit profile">
        <form onSubmit={save}>
          <label>Name<input style={field} required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>Email<input style={field} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label>New password (optional)<input style={field} type="password" minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <label>Current password<input style={field} type="password" autoComplete="current-password" required={email !== oldEmail || !!password} value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
          <p role="status">{message}</p>
          <button style={main} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" style={plain} onClick={() => editor.current?.close()}>Close</button>
        </form>
      </dialog>
    </>
  )
}
