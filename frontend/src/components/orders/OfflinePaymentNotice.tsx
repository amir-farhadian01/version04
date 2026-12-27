/**
 * The official payment text (docs/product/offers-orders-jobs-product-decision.md, section 6).
 * There is no online payment in the first version.
 */
export function OfflinePaymentNotice({ viewer = 'customer' }: { viewer?: 'customer' | 'business' }) {
  return (
    <p role="note" className="rounded-md border border-nh-border bg-nh-surface-elevated p-3 text-sm text-nh-text">
      Payment for this order is made by agreement or in person between you and the{' '}
      {viewer === 'customer' ? 'provider' : 'customer'}. No online payment is needed.
    </p>
  )
}
