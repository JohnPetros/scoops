import { useLocation } from '@tanstack/react-router'

export function useUrlPathname() {
  const { pathname, search } = useLocation()
  return { pathname, search: search as Record<string, unknown> }
}
