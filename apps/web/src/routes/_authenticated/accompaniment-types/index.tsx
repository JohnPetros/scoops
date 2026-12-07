import { createFileRoute, useNavigate, useSearch } from '@tanstack/react-router'
import { accompanimentTypesSearchSchema } from '@scoops/validation'

import { requireModuleAccessMiddleware } from '@/middlewares/require-module-access-middleware'
import { requireManagerMiddleware } from '@/middlewares/require-manager-middleware'
import { AccompanimentTypesPage } from '@/ui/mrp/widgets/pages/accompaniment-types-page'

export const Route = createFileRoute('/_authenticated/accompaniment-types/')({
  beforeLoad: async (options) => {
    await requireManagerMiddleware(options)
    await requireModuleAccessMiddleware(options)
  },
  validateSearch: accompanimentTypesSearchSchema,
  component: AccompanimentTypesRoute,
})

function AccompanimentTypesRoute() {
  const { page } = useSearch({ from: '/_authenticated/accompaniment-types/' })
  const navigate = useNavigate({ from: '/accompaniment-types/' })
  return (
    <AccompanimentTypesPage
      page={page}
      onPageChange={(nextPage) => void navigate({ search: { page: nextPage } })}
    />
  )
}
