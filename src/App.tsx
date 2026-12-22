import Account from './pages/Account'



export default function App() {
 // return <BookingFlow />;
if (new URLSearchParams(location.search).get('view') === 'login') 
  return <Account />
}
