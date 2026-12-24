import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

const EMPTY = { owner: '', name: '', phone: '', address: '', city: '',
  lat: '', lng: '', open: '09:00', close: '18:00' }

export default function ShopProfile({ businessId, onSaved }: { businessId: string; onSaved: () => void }) {
  const [form, setForm] = useState(EMPTY)
  const [email, setEmail] = useState('')
  const [ready, setReady] = useState(false)
  const [message, setMessage] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [show, setShow] = useState(false)

  useEffect(() => {
    async function load() {
      const { data: auth } = await supabase.auth.getUser()
      if (!auth.user) return
      const { data: shop, error } = await supabase.from('businesses')
        .select('name, phone, address, city, lat, lng, open_time, close_time')
        .eq('id', businessId).single()
      const { data: me } = await supabase.from('profiles')
        .select('full_name').eq('id', auth.user.id).single()
      if (error) return setMessage('Could not load your profile.')
      setEmail(auth.user.email ?? '')
      setForm({
        owner: me?.full_name ?? '', name: shop.name, phone: shop.phone ?? '',
        address: shop.address ?? '', city: shop.city, lat: String(shop.lat), lng: String(shop.lng),
        open: shop.open_time.slice(0, 5), close: shop.close_time.slice(0, 5)
      })
      setReady(true)
    }
    void load()
  }, [businessId])

  const field = (key: keyof typeof EMPTY) => ({
    value: form[key],
    required: true,
    onChange: (e: { target: { value: string } }) => setForm(f => ({ ...f, [key]: e.target.value }))
  })

  function locate() {
    if (!navigator.geolocation) return setMessage('Location is not supported. Type it in.')
    setMessage('Finding your location…')
    navigator.geolocation.getCurrentPosition(
      p => {
        setForm(f => ({ ...f, lat: String(p.coords.latitude), lng: String(p.coords.longitude) }))
        setMessage('Location found. Check the map, then save.')
      },
      () => setMessage('Location unavailable. Allow access or type it in.'),
      { enableHighAccuracy: true, timeout: 10000 })
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.rpc('update_shop', {
      p_business: businessId, p_owner: form.owner, p_name: form.name, p_phone: form.phone,
      p_address: form.address, p_city: form.city, p_lat: Number(form.lat), p_lng: Number(form.lng),
      p_open: form.open, p_close: form.close
    })
    setMessage(error ? error.message : 'Profile saved.')
    if (!error) onSaved()
  }

  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const el = e.currentTarget
    const f = new FormData(el)
    const next = String(f.get('next'))
    if (next !== f.get('confirm')) return setPasswordMessage('The new passwords do not match.')
    const check = await supabase.auth.signInWithPassword({ email, password: String(f.get('current')) })
    if (check.error) return setPasswordMessage('Current password could not be verified.')
    const { error } = await supabase.auth.updateUser({ password: next })
    setPasswordMessage(error ? error.message : 'Password changed.')
    if (!error) el.reset()
  }

  if (!ready) return <p>{message || 'Loading profile…'}</p>
  const type = show ? 'text' : 'password'

  return (
    <>
      <section className="sb-queue">
        <h2>Shop profile</h2>
        <p>Signed in as {email}</p>
        <form onSubmit={save}>
          <label>Owner name<input {...field('owner')} pattern="[A-Za-z][A-Za-z .]*" title="Letters only" /></label>
          <label>Shop name<input {...field('name')} /></label>
          <label>Phone<input {...field('phone')} inputMode="numeric" maxLength={10}
            pattern="[0-9]{10}" title="Exactly 10 digits" /></label>
          <label>Address<input {...field('address')} /></label>
          <label>City<input {...field('city')} /></label>
          <label>Opens<input {...field('open')} type="time" /></label>
          <label>Closes<input {...field('close')} type="time" /></label>
          <button type="button" onClick={locate}>Use my current location</button>
          <label>Latitude<input {...field('lat')} type="number" step="any" min="-90" max="90" /></label>
          <label>Longitude<input {...field('lng')} type="number" step="any" min="-180" max="180" /></label>
          <p><a href={`https://www.google.com/maps?q=${form.lat},${form.lng}`}
            target="_blank" rel="noreferrer">Check location on map</a></p>
          <button>Save profile</button>
        </form>
        {message && <p role="status">{message}</p>}
      </section>

      <section className="sb-queue">
        <h2>Change password</h2>
        <form onSubmit={changePassword}>
          <label>Current password<input name="current" type={type} required /></label>
          <label>New password<input name="next" type={type} required
            pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}"
            title="8 or more characters with a capital, small letter, number and symbol" /></label>
          <label>Confirm new password<input name="confirm" type={type} required /></label>
          <label><span><input type="checkbox" checked={show}
            onChange={e => setShow(e.target.checked)} /> Show passwords</span></label>
          <button>Change password</button>
        </form>
        {passwordMessage && <p role="status">{passwordMessage}</p>}
      </section>
    </>
  )
}