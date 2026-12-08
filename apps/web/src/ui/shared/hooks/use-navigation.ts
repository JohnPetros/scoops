import { useNavigate } from '@tanstack/react-router'

import { ROUTES, type RouteName } from '@/constants/routes'

export function useNavigation() {
  const navigate = useNavigate()

  function navigateTo(route: RouteName): Promise<void> {
    return navigate({ to: ROUTES[route] })
  }

  function navigateToPath(path: string, options?: { replace?: boolean }): Promise<void> {
    return navigate({ to: path, ...options })
  }

  return { navigateTo, navigateToPath }
}

export function useExternalNavigation() {
  function navigateToExternalUrl(url: string) {
    window.location.assign(url)
  }

  return { navigateToExternalUrl }
}
