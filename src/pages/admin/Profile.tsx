import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { isStrongPassword, passwordRules } from '../../lib/password'

export default function Profile({ name }: { name: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ''))
  }, [])

  async function changePassword(e: FormEvent) {
    e.preventDefault()
    if (!isStrongPassword(password)) return setMessage('Password does not meet all the rules.')
    const { error } = await supabase.auth.updateUser({ password })
    setMessage(error?.message ?? 'Password updated.')
    if (!error) setPassword('')
  }

  return (
    <div className="animate-fade-up max-w-md space-y-5 rounded-xl bg-white p-6 shadow-sm">
      <div>
        <p className="text-lg font-semibold text-gray-900">{name}</p>
        <p className="text-sm text-gray-500">{email}</p>
        <p className="text-sm text-gray-500">Role: Admin</p>
      </div>
      <form onSubmit={changePassword} className="space-y-3">
        <label className="block text-sm text-gray-700">New password
          <input type="password" autoComplete="new-password" required value={password}
            onChange={e => { setPassword(e.target.value); setMessage('') }}
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2" />
        </label>
        <ul className="space-y-1 text-sm">
          {passwordRules.map(r => (
            <li key={r.label} className={r.test(password) ? 'text-teal-700' : 'text-gray-500'}>
              {r.test(password) ? '✓' : '○'} {r.label}
            </li>
          ))}
        </ul>
        <button disabled={!isStrongPassword(password)}
          className="cursor-pointer rounded-lg bg-teal-700 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50">
          Change password
        </button>
      </form>
      {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
    </div>
  )
}