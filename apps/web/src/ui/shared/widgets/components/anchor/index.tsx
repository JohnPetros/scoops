import type { ComponentPropsWithoutRef } from 'react'

import { Link } from '@tanstack/react-router'

import { ROUTES, type RouteName } from '@/constants/routes'

export type AnchorProps = Omit<ComponentPropsWithoutRef<'a'>, 'href'> & {
  route: RouteName
  params?: Record<string, string>
  search?: Record<string, unknown>
}

export const Anchor = ({ children, params, route, search, ...props }: AnchorProps) => {
  return (
    <Link params={params} search={search} to={ROUTES[route]} {...props}>
      {children}
    </Link>
  )
}
