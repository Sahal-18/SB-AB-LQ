import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import ShopDashboard from './ShopDashboard'
import './queue.css'
import BookingFlow from '../booking/BookingFlow'
import '../booking/booking.css'
import AdminLayout from './AdminLayout'
type Me = { role: 'user' | 'shop' | 'admin'; name: string; shopId?: string }

export default function Account() {
  const [session, setSession] = useState<Session | null>()
  const [meState, setMeState] = useState<{ userId?: string; value?: Me }>({})
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [role, setRole] = useState<'user' | 'shop'>('user')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  const me = meState.userId === userId ? meState.value : undefined
  useEffect(() => {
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
      setMeState({ userId: id, value: { role: p.role, name: p.full_name, shopId } })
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
  if (!me) return <main className="sb-queue"><p>{message || 'Loading…'}</p></main>
  if (me.role === 'admin') return <AdminLayout name={me.name} />
  if (me.role === 'shop') return <ShopDashboard businessId={me.shopId!} />

return (
  <>
    <BookingFlow />
    <button className="sb-signout" onClick={() => void supabase.auth.signOut()}>Sign out</button>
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
          <label>{role === 'shop' ? 'Owner name' : 'Full name'}<input name="full_name" required /></label>
          <label>Phone<input name="phone" type="tel" required /></label>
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
        <label>Email<input name="email" type="email" required /></label>
        <label>Password<input name="password" type="password" minLength={6} required /></label>
        <button disabled={busy}>{mode === 'login' ? 'Sign in' : 'Register'}</button>
      </form>
      {message && <p role="alert">{message}</p>}
      <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage('') }}>
        {mode === 'login' ? 'Create an account' : 'I already have an account'}
      </button>
     </main>
    </div>
  )
}