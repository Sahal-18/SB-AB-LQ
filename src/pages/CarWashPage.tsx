import ShopPanel from './ShopPanel'

export default function CarWashPage({ businessId, name }: { businessId: string; name: string }) {
  return <ShopPanel businessId={businessId} name={name} type="carwash" />
}