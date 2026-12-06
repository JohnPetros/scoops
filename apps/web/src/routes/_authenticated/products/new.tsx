import { createFileRoute } from '@tanstack/react-router'

import { requireModuleAccessMiddleware } from '@/middlewares/require-module-access-middleware'
import { requireManagerMiddleware } from '@/middlewares/require-manager-middleware'
import { ProductRegistrationPage } from '@/ui/mrp/widgets/pages/product-registration-page'

export const Route = createFileRoute('/_authenticated/products/new')({
  beforeLoad: async (options) => {
    await requireManagerMiddleware(options)
    await requireModuleAccessMiddleware(options)
  },
  component: ProductRegistrationRoute,
})

function ProductRegistrationRoute() {
  return <ProductRegistrationPage />
}
