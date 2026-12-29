/// <reference types="vite-plugin-pwa/react" />
import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import ProgressBar from './ProgressBar'

export default function UpdatePrompt() {
  const [progress, setProgress] = useState(100)
  const [status, setStatus] = useState('Ready to install')
  const [updating, setUpdating] = useState(false)
  const timers = useRef<number[]>([])

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => {})
      }
      setInterval(check, 60_000)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing
        if (!worker) return
        setProgress(20)
        setStatus('Downloading new version…')
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installing') {
            setProgress(45)
            setStatus('Installing new version…')
          } else if (worker.state === 'installed') {
            setProgress(100)
            setStatus('Ready to install')
          }
        })
      })
    },
  })

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  async function update() {
    setUpdating(true)
    setProgress(15)
    setStatus('Preparing update…')
    const stages: [number, string][] = [
      [40, 'Applying update…'],
      [75, 'Finishing up…'],
      [95, 'Restarting app…'],
    ]
    timers.current = stages.map(([pct, text], i) =>
      window.setTimeout(() => {
        setProgress(pct)
        setStatus(text)
      }, (i + 1) * 250))
    await updateServiceWorker(true)
    setProgress(100)
    setStatus('Update complete')
    setUpdating(false)
  }

  if (!needRefresh) return null

  return (
    <div role="alert"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md flex-col gap-3 rounded-xl bg-gray-900 p-4 text-sm text-white shadow-lg">
      <div className="flex items-center gap-3">
        <span className="mr-auto">A new version is available.</span>
        <button type="button" disabled={updating} onClick={() => setNeedRefresh(false)}
          className="cursor-pointer text-gray-300 disabled:opacity-50">Later</button>
        <button type="button" disabled={updating} onClick={() => void update()}
          className="cursor-pointer rounded-lg bg-teal-600 px-4 py-2 font-medium text-white disabled:opacity-60">
          {updating ? 'Updating…' : 'Update'}
        </button>
      </div>
      <ProgressBar value={progress} label={status} tone="dark" />
    </div>
  )
}
