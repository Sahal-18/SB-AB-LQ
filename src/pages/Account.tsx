import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { signOut } from '../lib/signOut'
import ShopDashboard from './ShopDashboard'
import AdminLayout from './AdminLayout'
import BookingFlow from '../booking/BookingFlow'
import '../booking/booking.css'
import './queue.css'
import Layout from '../components/Layout'

type Me = { role: 'user' | 'shop' | 'admin'; name: string; shopId?: string }

export default function Account() {
  const [session, setSession] = useState<Session | null>()
  const [me, setMe] = useState<Me>()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [role, setRole] = useState<'user' | 'shop'>('user')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    setMe(undefined)
    if (!userId) return
    async function load(id: string) {
      const { data: p, error } = await supabase.from('profiles')
        .select('role, full_name, blocked').eq('id', id).single()
      if (error) return setMessage('Could not load your account. Refresh to try again.')
      if (p.blocked) {
        setMessage('Your account is blocked. Contact the admin.')
        await supabase.auth.signOut()
        return
      }
      let shopId: string | undefined
      if (p.role === 'shop') {
        const { data: shop } = await supabase.from('businesses')
          .select('id, status').eq('owner_id', id).single()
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
      setMe({ role: p.role, name: p.full_name, shopId })
    }
    void load(userId)
  }, [userId])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    const { email, password, ...details } =
      Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const { error } = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { ...details, role } } })
    if (error) setMessage(error.message)
    setBusy(false)
  }

  if (session === undefined) return <main>Loading…</main>

  if (session) {
    if (!me) return (
      <main className="sb-queue">
        <p>{message || 'Loading…'}</p>
        <button onClick={signOut}>Sign out</button>
      </main>
    )
    if (me.role === 'admin') return <AdminLayout name={me.name} />
    if (me.role === 'shop') return <ShopDashboard businessId={me.shopId!} />
    return (
      <>
        <BookingFlow />
        <button className="sb-signout" onClick={signOut}>Sign out</button>
      </>
    )
  }

   return (
    <div className="sb-home">
      <header className="sb-bar"><strong>SlotBook</strong></header>
      <main className="sb sb-auth">
        <header className="sb-header">
          <h1>{mode === 'login' ? 'Sign in' : 'Register'}</h1>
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
              <label>Shop name<input name="shop_name" required /></label>
              <label>Category
                <select name="type">
                  <option value="salon">Salon</option>
                  <option value="clinic">Clinic</option>
                  <option value="carwash">Car wash</option>
                </select>
              </label>
              <label>Address<input name="address" required /></label>
              <label>City<input name="city" required /></label>
              <button type="button" onClick={e => {
                const form = e.currentTarget.form!
                navigator.geolocation?.getCurrentPosition(p => {
                  (form.elements.namedItem('lat') as HTMLInputElement).value = String(p.coords.latitude);
                  (form.elements.namedItem('lng') as HTMLInputElement).value = String(p.coords.longitude)
                }, () => setMessage('Location unavailable. Type it in.'))
              }}>Use my location</button>
              <label>Latitude<input name="lat" type="number" step="any" required /></label>
              <label>Longitude<input name="lng" type="number" step="any" required /></label>
            </>}
          </>}

          <label>Email
            <input name="email" type="email" required
              pattern="[^@\s]+@[^@\s]+\.[A-Za-z]{2,}"
              title="Enter an email like name@example.com" />
          </label>

          <label htmlFor="password">Password</label>
          <div className="sb-password">
            <input id="password" name="password" type={showPassword ? 'text' : 'password'} required
              pattern={mode === 'register'
                ? '(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}'
                : undefined}
              title={mode === 'register'
                ? 'At least 8 characters with a capital, a small letter, a number and a symbol.'
                : undefined} />
            <button type="button" className="sb-eye" onClick={() => setShowPassword(v => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
                {showPassword && <path d="M4 4l16 16" />}
              </svg>
            </button>
          </div>
          {mode === 'register' &&
            <p>Use at least 8 characters with a capital, a small letter, a number and a symbol.</p>}

          <button type="submit" disabled={busy}>
            {mode === 'login' ? 'Sign in' : 'Register'}
          </button>
        </form>

        {message && <p role="alert">{message}</p>}
        <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage('') }}>
          {mode === 'login' ? 'Create an account' : 'I already have an account'}
        </button>
      </main>
    </div>
  )
}