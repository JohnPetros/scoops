import type { GlobalSearchPageKey } from '@scoops/core/identity/domain/structures'
import { type BlockedModuleSearch, blockedModuleSearchSchema } from '@scoops/validation'

export const ROUTES = {
  root: '/',
  termsOfUse: '/terms-of-use',
  privacyPolicy: '/privacy-policy',
  login: '/login',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  accessDenied: '/access-denied',
  app: '/dashboard',
  onboarding: '/onboarding',
  onboardingConfirm: '/onboarding/confirm',
  users: '/users',
  userDetails: '/users/$userId',
  invitationAccept: '/invitation/accept',
  products: '/products',
  newProduct: '/products/new',
  productDetails: '/products/$productId',
  productDetailsStock: '/products/$productId/stock',
  productDetailsRecipe: '/products/$productId/recipe',
  productDetailsAccompaniments: '/products/$productId/accompaniments',
  productDetailsPortions: '/products/$productId/portions',
  productDetailsPrices: '/products/$productId/prices',
  productDetailsSettings: '/products/$productId/settings',
  accompanimentTypes: '/accompaniment-types',
  newSale: '/sales/new',
  orders: '/orders',
  orderDetails: '/orders/$orderId',
  salesChannels: '/sales-channels',
  discounts: '/discounts',
  newDiscount: '/discounts/new',
  discountDetails: '/discounts/$discountId',
  subscription: '/subscription',
  blockedModule: '/blocked-module',
  account: '/account',
  shopSettings: '/shop-settings',
  notifications: '/notifications',
} as const

export const GLOBAL_SEARCH_PAGE_ROUTES = {
  dashboard: ROUTES.app,
  products: ROUTES.products,
  newSale: ROUTES.newSale,
  orders: ROUTES.orders,
  salesChannels: ROUTES.salesChannels,
  discounts: ROUTES.discounts,
  users: ROUTES.users,
  shopSettings: ROUTES.shopSettings,
  subscription: ROUTES.subscription,
  account: ROUTES.account,
  accompanimentTypes: ROUTES.accompanimentTypes,
} satisfies Record<GlobalSearchPageKey, RoutePath>

export type BlockedModule = NonNullable<BlockedModuleSearch['module']>

export const ROUTE_PREFIX_MODULES: Readonly<Record<string, BlockedModule>> = {
  [ROUTES.products]: 'mrp',
  [ROUTES.accompanimentTypes]: 'mrp',
  '/sales': 'pdv',
  [ROUTES.orders]: 'pdv',
  [ROUTES.salesChannels]: 'pdv',
  [ROUTES.discounts]: 'pdv',
  [ROUTES.app]: 'analytics',
}

export function getRouteModule(path: string): BlockedModule | undefined {
  const [pathname] = path.split(/[?#]/, 1)

  return Object.entries(ROUTE_PREFIX_MODULES).find(
    ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )?.[1]
}

export function productRecipeRoute(productId: string): string {
  return ROUTES.productDetailsRecipe.replace('$productId', productId)
}

export function productDetailsRoute(productId: string): string {
  return ROUTES.productDetails.replace('$productId', productId)
}

export function productAccompanimentsRoute(productId: string): string {
  return ROUTES.productDetailsAccompaniments.replace('$productId', productId)
}

export function productPortionsRoute(productId: string): string {
  return ROUTES.productDetailsPortions.replace('$productId', productId)
}

export function productStockRoute(productId: string): string {
  return ROUTES.productDetailsStock.replace('$productId', productId)
}

export function discountDetailsRoute(discountId: string): string {
  return ROUTES.discountDetails.replace('$discountId', discountId)
}

export function orderDetailsRoute(orderId: string): string {
  return ROUTES.orderDetails.replace('$orderId', orderId)
}

export type RouteName = keyof typeof ROUTES
export type RoutePath = (typeof ROUTES)[RouteName]

export const MODULE_ENTRY_ROUTES: Readonly<Record<BlockedModule, string>> = {
  mrp: ROUTES.products,
  pdv: ROUTES.orders,
  analytics: ROUTES.app,
}

// The blocked page stands in for a module page, so navigation keeps that module marked.
export function getNavigationPathname(pathname: string, search: Record<string, unknown>) {
  if (pathname.replace(/\/$/, '') !== ROUTES.blockedModule) return pathname

  const { module, returnTo } = blockedModuleSearchSchema.parse(search)
  const blockedModule = module ?? (returnTo ? getRouteModule(returnTo) : undefined)

  return blockedModule ? MODULE_ENTRY_ROUTES[blockedModule] : pathname
}
