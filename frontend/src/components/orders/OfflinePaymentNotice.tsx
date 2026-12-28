import { useLanguage } from '../../i18n'

/**
 * The official payment text (docs/product/offers-orders-jobs-product-decision.md, section 6).
 * There is no online payment in the first version.
 */
export function OfflinePaymentNotice({ viewer = 'customer' }: { viewer?: 'customer' | 'business' }) {
  const { t, dir, language } = useLanguage()
  return (
    <p role="note" dir={dir} lang={language} className="rounded-md border border-nh-border bg-nh-surface-elevated p-3 text-base text-nh-text">
      {t(viewer === 'customer' ? 'order.payCustomer' : 'order.payBusiness')}
    </p>
  )
}
