import { createFileRoute } from '@tanstack/react-router'

import { requireModuleAccessMiddleware } from '@/middlewares/require-module-access-middleware'
import { requireManagerMiddleware } from '@/middlewares/require-manager-middleware'
import { ComboDiscountPage } from '@/ui/pdv/widgets/pages/combo-discount-page'

export const Route = createFileRoute('/_authenticated/discounts/new')({
  beforeLoad: async (options) => {
    await requireManagerMiddleware(options)
    await requireModuleAccessMiddleware(options)
  },
  component: NewDiscountRoute,
})

function NewDiscountRoute() {
  return <ComboDiscountPage mode='create' />
}
