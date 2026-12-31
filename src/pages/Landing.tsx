import { useEffect, useRef, useState } from 'react'
import { useCategories } from '../lib/categories'
import { CategoryIcon } from '../booking/categories'
import BusinessList from '../booking/BusinessList'
import type { Business } from '../lib/types'
import './auth.css'

type Props = { onSignIn: () => void; onJoin: (role: 'user' | 'shop') => void }

export default function Landing({ onSignIn, onJoin }: Props) {
  const categories = useCategories().filter(c => c.active)
  const [category, setCategory] = useState<string | null>(null)
  const [shop, setShop] = useState<Business | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (shop) dialog.current?.showModal()
  }, [shop])

  // remember the shop, so it opens after login
  function proceed(next: () => void) {
    sessionStorage.setItem('pickedShop', JSON.stringify(shop))
    next()
  }

  return (
    <div className="au">
      <header className="au-bar">
        <button className="au-brand" onClick={() => setCategory(null)}>SlotBook</button>
        <nav className="au-actions" aria-label="Account">
          <button className="au-ghost" onClick={onSignIn}>Log in</button>
          <button className="au-gold" onClick={() => onJoin('user')}>Sign up</button>
        </nav>
      </header>

      {category ? (
        <div className="sb-home sb-inner">
          <BusinessList category={category} onSelect={setShop} onBack={() => setCategory(null)} />
        </div>
      ) : <>
        <section className="au-hero">
          <div>
            <h1>Skip the wait. Book your slot.</h1>
            <p>Find a shop, reserve a time and arrive when it’s your turn.</p>
          </div>
        </section>

        <main className="au-main">
          <h2>What would you like to book?</h2>
          <ul className="au-list">
            {categories.map(c => (
              <li key={c.id}>
                <button onClick={() => setCategory(c.id)}>
                  <CategoryIcon id={c.id} />
                  <span><strong>{c.name}</strong><small>{c.hint}</small></span>
                </button>
              </li>
            ))}
          </ul>

          <h2>How it works</h2>
          <ol className="au-steps">
            <li><strong>Choose a shop</strong>Browse salons, car washes and clinics.</li>
            <li><strong>Log in and book</strong>Pick a service and a free time.</li>
            <li><strong>Arrive just in time</strong>The app tells you if the time changes.</li>
          </ol>

          <h2>Own a shop?</h2>
          <button className="au-link" onClick={() => onJoin('shop')}>Register your shop</button>
        </main>
      </>}

      <footer className="au-foot">SlotBook. Book your slot, arrive just in time.</footer>

      {shop && (
        <dialog ref={dialog} className="au-dialog" aria-labelledby="ask-title"
          onClose={() => setShop(null)}>
          <h2 id="ask-title">Log in to see services</h2>
          <p>Log in or sign up to book at {shop.name}.</p>
          <button className="au-primary" onClick={() => proceed(onSignIn)}>Log in</button>
          <button onClick={() => proceed(() => onJoin('user'))}>Sign up</button>
          <button className="au-link" onClick={() => dialog.current?.close()}>Keep browsing</button>
        </dialog>
      )}
    </div>
  )
}