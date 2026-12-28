import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type Shop = {
  name: string
  address: string
  city: string
  phone: string
  open_time: string
  close_time: string
}

export default function ShopProfile({ businessId, onSaved }: { businessId: string; onSaved: () => void }) {
  const [shop, setShop] = useState<Shop>()
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    void (async () => {
      const { data, error } = await supabase.from('businesses')
        .select('name, address, city, phone, open_time, close_time')
        .eq('id', businessId).single()
      if (!active) return
      if (error) return setMessage(error.message)
      setShop({
        name: data.name ?? '',
        address: data.address ?? '',
        city: data.city ?? '',
        phone: data.phone ?? '',
        open_time: data.open_time ?? '',
        close_time: data.close_time ?? '',
      })
    })()
    return () => { active = false }
  }, [businessId])

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!shop) return
    setSaving(true)
    setMessage('')
    const { error } = await supabase.from('businesses').update({
      name: shop.name.trim(),
      address: shop.address.trim(),
      city: shop.city.trim(),
      phone: shop.phone.trim(),
      open_time: shop.open_time,
      close_time: shop.close_time,
    }).eq('id', businessId)
    setSaving(false)
    if (error) return setMessage(error.message)
    setMessage('Saved.')
    onSaved()
  }

  if (!shop) return <p>{message || 'Loading profile…'}</p>

  function set(key: keyof Shop) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setShop(s => s ? { ...s, [key]: e.target.value } : s)
  }

  return (
    <section className="sb-queue">
      <h2>Profile</h2>
      <form onSubmit={save}>
        <label>Shop name<input value={shop.name} onChange={set('name')} pattern=".*\S.*" required /></label>
        <label>Phone<input value={shop.phone} onChange={set('phone')} type="tel" inputMode="numeric" maxLength={10} pattern="[0-9]{10}" title="Enter exactly 10 digits." /></label>
        <label>Address<input value={shop.address} onChange={set('address')} pattern=".*\S.*" required /></label>
        <label>City<input value={shop.city} onChange={set('city')} pattern=".*\S.*" required /></label>
        <label>Opens at<input value={shop.open_time} onChange={set('open_time')} type="time" required /></label>
        <label>Closes at<input value={shop.close_time} onChange={set('close_time')} type="time" required /></label>
        <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
      </form>
      {message && <p role="status">{message}</p>}
    </section>
  )
}
