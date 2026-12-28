import Account from './pages/Account'
import Queue from './pages/Queue'


export default function App() {
  const q = new URLSearchParams(location.search)
  if (q.has('booking')) return <Queue />
  return <Account />
}