/// <reference types="vite-plugin-pwa/react" />
import { useRegisterSW } from 'virtual:pwa-register/react'

export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      // an installed app can stay open for days, so keep checking
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => {})
      }
      setInterval(check, 60_000)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
    },
  })

  if (!needRefresh) return null

  return (
    <div role="alert"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-gray-900 p-4 text-sm text-white shadow-lg">
      <span className="mr-auto">A new version is available.</span>
      <button onClick={() => setNeedRefresh(false)} className="cursor-pointer text-gray-300">Later</button>
      <button onClick={() => void updateServiceWorker(true)}
        className="cursor-pointer rounded-lg bg-teal-600 px-4 py-2 font-medium text-white">Update</button>
    </div>
  )
}