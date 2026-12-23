import Account from './pages/Account'
import BookSlot from './pages/BookSlot'
import Queue from './pages/Queue'

const q = new URLSearchParams(location.search)
const book = q.get('book')


export default function App() {
 // return <BookingFlow />;
if (new URLSearchParams(location.search).get('view') === 'login') 
  return <Account />

if (q.get('view') === 'login') return <Account />
if (book) return <BookSlot businessId={book} />
if (q.has('booking')) return <Queue />
}
