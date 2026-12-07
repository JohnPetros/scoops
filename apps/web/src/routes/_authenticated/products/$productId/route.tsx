import { createFileRoute, Outlet } from '@tanstack/react-router'

import { requireModuleAccessMiddleware } from '@/middlewares/require-module-access-middleware'

export const Route = createFileRoute('/_authenticated/products/$productId')({
  beforeLoad: requireModuleAccessMiddleware,
  component: ProductDetailsRoute,
})

function ProductDetailsRoute() {
  return <Outlet />
}
