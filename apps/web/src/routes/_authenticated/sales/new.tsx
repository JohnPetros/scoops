import { createFileRoute } from '@tanstack/react-router'

import { requireModuleAccessMiddleware } from '@/middlewares/require-module-access-middleware'
import { NewSalePage } from '@/ui/pdv/widgets/pages/new-sale-page'

export const Route = createFileRoute('/_authenticated/sales/new')({
  beforeLoad: requireModuleAccessMiddleware,
  component: NewSaleRoute,
})

function NewSaleRoute() {
  return <NewSalePage />
}
