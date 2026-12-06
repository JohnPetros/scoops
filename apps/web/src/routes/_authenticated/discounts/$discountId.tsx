import { createFileRoute } from '@tanstack/react-router'

import { requireModuleAccessMiddleware } from '@/middlewares/require-module-access-middleware'
import { ComboDiscountPage } from '@/ui/pdv/widgets/pages/combo-discount-page'

export const Route = createFileRoute('/_authenticated/discounts/$discountId')({
  beforeLoad: requireModuleAccessMiddleware,
  component: DiscountDetailsRoute,
})

function DiscountDetailsRoute() {
  const { discountId } = Route.useParams()
  return <ComboDiscountPage comboId={discountId} mode='edit' />
}
