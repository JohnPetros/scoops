import { createFileRoute } from '@tanstack/react-router'
import { DashboardPage } from '@/ui/analytics/widgets/pages/dashboard-page'
import { requireDashboardOrRedirectOperatorMiddleware } from '@/middlewares/require-dashboard-or-redirect-operator-middleware'
import { requireModuleAccessMiddleware } from '@/middlewares/require-module-access-middleware'

export const Route = createFileRoute('/_authenticated/dashboard/')({
  beforeLoad: async (options) => {
    await requireDashboardOrRedirectOperatorMiddleware(options)
    await requireModuleAccessMiddleware(options)
  },
  component: DashboardPage,
})
