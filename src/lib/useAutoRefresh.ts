import { useEffect, useRef } from 'react'
import { flush } from './outbox'

export function useAutoRefresh(refresh: () => unknown) {
  const latest = useRef(refresh)
  useEffect(() => { latest.current = refresh })

  useEffect(() => {
    async function run() {
      if (!navigator.onLine) return
      await flush() // send queued changes first, so the reload includes them
      await latest.current()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') void run()
    }
    const onOnline = () => void run()

    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
}