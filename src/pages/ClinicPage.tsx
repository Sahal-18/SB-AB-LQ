import ShopPanel from './ShopPanel'

export default function ClinicPage({ businessId, name }: { businessId: string; name: string }) {
  return <ShopPanel businessId={businessId} name={name} type="clinic" />
}