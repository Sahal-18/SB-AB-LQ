import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { signOut } from '../lib/signOut'
import { useCategories } from '../lib/categories'
import ShopDashboard from './ShopDashboard'
import AdminLayout from './AdminLayout'
import BookingFlow from '../booking/BookingFlow'
import Layout from '../components/Layout'
import WashAlerts from './WashAlerts'
import Landing from './Landing'
import '../booking/booking.css'
import './queue.css'
import './auth.css'

type Me = { role: 'user' | 'shop' | 'admin'; name: string; shopId?: string; userId: string }
type Mode = 'home' | 'login' | 'register' | 'forgot'
const STRONG = '(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}'
const RULE = 'Use at least 8 characters with a capital, a small letter, a number and a symbol.'
const TEXT = {
  login: ['Welcome back', 'Sign in'], register: ['Create your account', 'Create account'],
  forgot: ['Reset your password', 'Send reset link']
}

function modeFromUrl(): Mode {
  const q = new URLSearchParams(location.search)
  const view = q.get('view')
  if (view === 'login' || view === 'register') return view
  // notification and shortcut links go straight to sign in
  return view || q.has('tab') || location.pathname === '/queue' ? 'login' : 'home'
}

function Password({ name, label, strong }: { name: string; label: string; strong?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <label>{label}
      <span className="au-pass">
        <input name={name} type={show ? 'text' : 'password'} required
          pattern={strong ? STRONG : undefined} title={strong ? RULE : undefined} />
        <button type="button" aria-pressed={show} aria-label="Show password"
          onClick={() => setShow(v => !v)}>{show ? 'Hide' : 'Show'}</button>
      </span>
    </label>
  )
}

export default function Account() {
  const categories = useCategories().filter(c => c.active)
  const [session, setSession] = useState<Session | null>()
  const [me, setMe] = useState<Me>()
  const [mode, setMode] = useState<Mode>(modeFromUrl)
  const [role, setRole] = useState<'user' | 'shop'>('user')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [recovering, setRecovering] = useState(
    () => new URLSearchParams(location.search).get('view') === 'reset')

  function go(next: Mode) {
    history.pushState(null, '', next === 'home' ? '/' : `/?view=${next}`)
    setMode(next)
    setMessage('')
  }

  useEffect(() => {
    const back = () => setMode(modeFromUrl())
    window.addEventListener('popstate', back)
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
    return () => {
      window.removeEventListener('popstate', back)
      data.subscription.unsubscribe()
    }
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
        setMode('login')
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
    } else if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setMessage(error.message)
    } else {
      const { data, error } = await supabase.auth.signUp(
        { email, password, options: { data: { ...details, role } } })
      if (error) setMessage(error.message)
      else if (!data.session) setMessage('Check your email to confirm your account.')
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
    setRecovering(false)
    go('login')
    setMessage('Password changed. Sign in with the new one.')
  }

  function locate(form: HTMLFormElement) {
    if (!navigator.geolocation) return setMessage('Location unavailable. Type it in.')
    navigator.geolocation.getCurrentPosition(p => {
      (form.elements.namedItem('lat') as HTMLInputElement).value = String(p.coords.latitude);
      (form.elements.namedItem('lng') as HTMLInputElement).value = String(p.coords.longitude)
    }, () => setMessage('Location unavailable. Type it in.'))
  }

  if (session === undefined) return <main>Loading…</main>

  if (recovering && session) return (
    <div className="au">
      <main className="au-form">
        <h2>Set a new password</h2>
        {message && <p className="au-msg" role="alert">{message}</p>}
        <form onSubmit={saveNewPassword}>
          <Password name="next" label="New password" strong />
          <Password name="confirm" label="Confirm password" />
          <p className="au-note">{RULE}</p>
          <button className="au-primary">Save password</button>
        </form>
      </main>
    </div>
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

  if (mode === 'home') return (
    <Landing onSignIn={() => go('login')} onJoin={r => { setRole(r); go('register') }} />
  )

  const [title, action] = TEXT[mode]

  return (
    <div className="au au-split">
      <aside className="au-side">
        <button className="au-ghost" onClick={() => go('home')}>Back to home</button>
        <div>
          <h1>Skip the wait.</h1>
          <p>Book your slot and arrive just in time.</p>
        </div>
        <strong>SlotBook</strong>
      </aside>

      <main className="au-form">
        <h2>{title}</h2>
        {message && <p className="au-msg" role="alert">{message}</p>}
        <form onSubmit={submit}>
          {mode === 'register' && <>
            <div className="au-tabs" role="group" aria-label="Account type">
              {(['user', 'shop'] as const).map(r => (
                <button type="button" key={r} aria-pressed={role === r} onClick={() => setRole(r)}>
                  {r === 'user' ? 'Customer' : 'Shop owner'}
                </button>
              ))}
            </div>
            <label>{role === 'shop' ? 'Owner name' : 'Full name'}
              <input name="full_name" autoComplete="name" required pattern="[A-Za-z][A-Za-z .]*"
                title="Use letters only. Spaces and dots are allowed." />
            </label>
            <label>Phone
              <input name="phone" type="tel" inputMode="numeric" required maxLength={10}
                pattern="[0-9]{10}" title="Enter exactly 10 digits." />
            </label>
            {role === 'shop' && <>
              <label>Shop name<input name="shop_name" pattern=".*\S.*" required /></label>
              <label>Category
                <select name="type" required>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label>Address<input name="address" pattern=".*\S.*" required /></label>
              <label>City<input name="city" pattern=".*\S.*" required /></label>
              <button type="button" onClick={e => locate(e.currentTarget.form!)}>
                Use my location
              </button>
              <label>Latitude<input name="lat" type="number" step="any" min="-90" max="90" required /></label>
              <label>Longitude<input name="lng" type="number" step="any" min="-180" max="180" required /></label>
            </>}
          </>}

          <label>Email
            <input name="email" type="email" autoComplete="email" required
              pattern="[^@\s]+@[^@\s]+\.[A-Za-z]{2,}" title="Enter an email like name@example.com" />
          </label>
          {mode !== 'forgot' &&
            <Password key={mode} name="password" label="Password" strong={mode === 'register'} />}
          {mode === 'register' && <p className="au-note">{RULE}</p>}
          <button className="au-primary" disabled={busy}>{busy ? 'Please wait…' : action}</button>
        </form>

        {mode === 'login' &&
          <button className="au-link" onClick={() => go('forgot')}>Forgot password?</button>}
        <div>
          <button className="au-link" onClick={() => go(mode === 'login' ? 'register' : 'login')}>
            {mode === 'login' ? 'New here? Create an account' : 'Back to sign in'}
          </button>
        </div>
      </main>
    </div>
  )
}