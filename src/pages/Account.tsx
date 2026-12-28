import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { signOut } from '../lib/signOut'
import ShopDashboard from './ShopDashboard'
import AdminLayout from './AdminLayout'
import BookingFlow from '../booking/BookingFlow'
import '../booking/booking.css'
import './queue.css'
import WashAlerts from './WashAlerts'


import { useCategories } from '../lib/categories'
import Layout from '../components/Layout'


type Me = { role: 'user' | 'shop' | 'admin'; name: string; shopId?: string; userId: string }
const STRONG = '(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}'
const RULE = 'At least 8 characters with a capital, a small letter, a number and a symbol.'

function PasswordInput({ name, label, strong }: { name: string; label: string; strong: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <>
      <label htmlFor={name}>{label}</label>
      <div className="sb-password">
        <input id={name} name={name} type={show ? 'text' : 'password'} required
          pattern={strong ? STRONG : undefined} title={strong ? RULE : undefined} />
        <button type="button" className="sb-eye" onClick={() => setShow(v => !v)}
          aria-label={show ? 'Hide password' : 'Show password'}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
            {show && <path d="M4 4l16 16" />}
          </svg>
        </button>
      </div>
    </>
  )
}

export default function Account() {
  const categories = useCategories().filter(c => c.active)
  const [session, setSession] = useState<Session | null>()
  const [me, setMe] = useState<Me>()
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login')
  const [role, setRole] = useState<'user' | 'shop'>('user')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [recovering, setRecovering] = useState(
    () => new URLSearchParams(location.search).get('view') === 'reset')

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setSession(s)
    })
    if (new URLSearchParams(location.search).get('view') === 'reset') {
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session) return
        setRecovering(false)
        setMode('forgot')
        setMessage('That reset link is invalid or expired. Request a new one.')
      })
    }
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    if (!userId || recovering) return
    let active = true
    void (async () => {
      const { data: p, error } = await supabase.from('profiles')
        .select('role, full_name, blocked').eq('id', userId).single()
      if (!active) return
      if (error) return setMessage('Could not load your account. Refresh to try again.')
      if (p.blocked) {
        setMessage('Your account is blocked. Contact the admin.')
        await supabase.auth.signOut()
        return
      }
      let shopId: string | undefined
      if (p.role === 'shop') {
        const { data: shop } = await supabase.from('businesses')
          .select('id, status').eq('owner_id', userId).single()
        if (!active) return
        if (shop?.status !== 'approved') {
          setMessage(shop?.status === 'rejected'
            ? 'Your shop was not approved. Contact the admin.'
            : 'Your shop is waiting for admin approval.')
          setMode('login')
          await supabase.auth.signOut()
          return
        }
        shopId = shop.id
      }
      setMessage('')
      setMe({ role: p.role, name: p.full_name, shopId, userId })
    })()
    return () => { active = false }
  }, [userId, recovering])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    const { email, password, ...details } =
      Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    if (mode === 'forgot') {
      const { error } = await supabase.auth.resetPasswordForEmail(email,
        { redirectTo: `${location.origin}/?view=reset` })
      setMessage(error ? error.message : 'If that email is registered, a reset link has been sent.')
    } else {
      const { error } = mode === 'login'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { data: { ...details, role } } })
      if (error) setMessage(error.message)
    }
    setBusy(false)
  }

  async function saveNewPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (f.get('next') !== f.get('confirm')) return setMessage('The passwords do not match.')
    const { error } = await supabase.auth.updateUser({ password: String(f.get('next')) })
    if (error) return setMessage(error.message)
    await supabase.auth.signOut()
    history.replaceState(null, '', '/?view=login')
    setRecovering(false)
    setMode('login')
    setMessage('Password changed. Sign in with the new one.')
  }

  if (session === undefined) return <main>Loading�</main>

  if (recovering && session) return (
    <main className="sb sb-auth">
      <h1>Set a new password</h1>
      <form onSubmit={saveNewPassword}>
        <PasswordInput name="next" label="New password" strong />
        <PasswordInput name="confirm" label="Confirm password" strong={false} />
        <p>{RULE}</p>
        <button type="submit">Save password</button>
      </form>
      {message && <p role="alert">{message}</p>}
    </main>
  )

  if (session) {
    if (!me || me.userId !== session.user.id) return (
      <main className="sb-queue">
        <p>{message || 'Loading…'}</p>
        <button onClick={signOut}>Sign out</button>
      </main>
    )
   if (session) {
  if (!me || me.userId !== session.user.id) return (
    <main className="sb-queue">
      <p>{message || 'Loading…'}</p>
      <button onClick={signOut}>Sign out</button>
    </main>
  )
  if (me.role === 'admin') return <AdminLayout name={me.name} />
  if (me.role === 'shop') return <ShopDashboard businessId={me.shopId!} />
  return (
    <Layout name={me.name}>
      <WashAlerts />
      <BookingFlow />
    </Layout>
  )
}
  
  }

  const title = { login: 'Sign in', register: 'Register', forgot: 'Reset password' }[mode]
  {/* const action = { login: 'Sign in', register: 'Register', forgot: 'Send reset link' }[mode] */}

  return (
    <div className="sb-home">
      <header className="sb-bar"><strong>SlotBook</strong></header>
      <main className="sb sb-auth">
        <header className="sb-header">
          <h1>{title}</h1>
          <p>Book your slot, arrive just in time.</p>
        </header>

        <form onSubmit={submit}>
          {mode === 'register' && <>
            <fieldset>
              <legend>Register as</legend>
              {(['user', 'shop'] as const).map(r => (
                <button type="button" key={r} aria-pressed={role === r} onClick={() => setRole(r)}>
                  {r === 'user' ? 'User' : 'Shop'}
                </button>
              ))}
            </fieldset>
            <label>{role === 'shop' ? 'Owner name' : 'Full name'}
              <input name="full_name" required pattern="[A-Za-z][A-Za-z .]*"
                title="Use letters only. Spaces and dots are allowed." />
            </label>
            <label>Phone
              <input name="phone" type="tel" inputMode="numeric" required maxLength={10}
                pattern="[0-9]{10}" title="Enter exactly 10 digits." />
            </label>
            {role === 'shop' && <>
              <label>Shop name<input name="shop_name" pattern=".*\S.*" required /></label>
              <label>Category
                <select name="type">
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label>Address<input name="address" pattern=".*\S.*" required /></label>
              <label>City<input name="city" pattern=".*\S.*" required /></label>
              <button type="button" onClick={e => {
                const form = e.currentTarget.form!
                navigator.geolocation?.getCurrentPosition(p => {
                  (form.elements.namedItem('lat') as HTMLInputElement).value = String(p.coords.latitude);
                  (form.elements.namedItem('lng') as HTMLInputElement).value = String(p.coords.longitude)
                }, () => setMessage('Location unavailable. Type it in.'))
              }}>Use my location</button>
              <label>Latitude<input name="lat" type="number" step="any" min="-90" max="90" required /></label>
              <label>Longitude<input name="lng" type="number" step="any" min="-180" max="180" required /></label>
            </>}
          </>}

          <label>Email
            <input name="email" type="email" required
              pattern="[^@\s]+@[^@\s]+\.[A-Za-z]{2,}"
              title="Enter an email like name@example.com" />
          </label>
          {mode !== 'forgot' &&
            <PasswordInput name="password" label="Password" strong={mode === 'register'} />}
          {mode === 'register' && <p>{RULE}</p>}

          <button type="submit" disabled={busy}>{action}</button>
        </form>

        {message && <p role="alert">{message}</p>}
        {mode === 'login' &&
          <button onClick={() => { setMode('forgot'); setMessage('') }}>Forgot password?</button>}
        <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage('') }}>
          {mode === 'login' ? 'Create an account' : 'Back to sign in'}
        </button>
      </main>
    </div>
  )
}
