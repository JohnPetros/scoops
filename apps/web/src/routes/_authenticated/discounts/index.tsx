import { createFileRoute } from '@tanstack/react-router'
import { comboListQuerySchema } from '@scoops/validation'

import { requireModuleAccessMiddleware } from '@/middlewares/require-module-access-middleware'
import { DiscountsPage } from '@/ui/pdv/widgets/pages/discounts-page'

export const Route = createFileRoute('/_authenticated/discounts/')({
  beforeLoad: requireModuleAccessMiddleware,
  validateSearch: comboListQuerySchema,
  component: DiscountsPage,
})
