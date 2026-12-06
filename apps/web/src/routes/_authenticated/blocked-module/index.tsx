import { createFileRoute, redirect } from '@tanstack/react-router'

import { type BlockedModuleSearch, blockedModuleSearchSchema } from '@scoops/validation'

import { getRouteModule, ROUTES } from '@/constants/routes'
import { sanitizeReturnTo } from '@/middlewares/sanitize-return-to'
import { BlockedModulePage } from '@/ui/billing/widgets/pages/blocked-module-page'

export const Route = createFileRoute('/_authenticated/blocked-module/')({
  validateSearch: validateBlockedModuleSearch,
  beforeLoad: ({ search }) => {
    if (!search.module) throw redirect({ to: ROUTES.account })
  },
  component: BlockedModuleRoute,
})

// A 402 from outside a module sends no `module`, so `returnTo` has to name it.
function validateBlockedModuleSearch(
  search: Record<string, unknown>,
): BlockedModuleSearch {
  const { module, returnTo } = blockedModuleSearchSchema.parse(search)
  const sanitized = sanitizeReturnTo(returnTo)
  const pathname = sanitized?.split('?')[0].replace(/\/$/, '')
  const safeReturnTo = pathname === ROUTES.blockedModule ? undefined : sanitized
  const returnToModule = safeReturnTo ? getRouteModule(safeReturnTo) : undefined

  return { module: module ?? returnToModule, returnTo: safeReturnTo }
}

function BlockedModuleRoute() {
  const { module, returnTo } = Route.useSearch()

  if (!module) return null

  return <BlockedModulePage module={module} returnTo={returnTo} />
}
