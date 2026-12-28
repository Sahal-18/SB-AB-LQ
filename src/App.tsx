import Account from './pages/Account'
import Queue from './pages/Queue'
import CarWashBooking from './pages/CarWashBooking'


export default function App() {
  const q = new URLSearchParams(location.search)
  if (q.has('booking')) return <Queue />
  const wash = q.get('wash')
  if (wash) return <CarWashBooking businessId={wash} />
  return <Account />
}