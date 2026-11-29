import { act, renderHook } from '@testing-library/react'
import { createElement, type PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useSalesAnalyticsQuery } from '@/ui/analytics/hooks/use-sales-analytics-query'
import { useStockAttentionQuery } from '@/ui/analytics/hooks/use-stock-attention-query'

import { AuthContext } from '@/ui/shared/contexts/auth-context'

import { useDashboardPage } from '../use-dashboard-page'

const { serverFunction } = vi.hoisted(() => ({
  serverFunction: {
    validate: undefined as ((data: unknown) => unknown) | undefined,
    received: [] as unknown[],
  },
}))

vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({
    validator(schema: { parse: (data: unknown) => unknown }) {
      serverFunction.validate = (data) => schema.parse(data)
      return {
        handler:
          () =>
          async ({ data }: { data: unknown }) => {
            serverFunction.received.push(serverFunction.validate?.(data))
            return { accepted: true }
          },
      }
    },
  }),
}))
vi.mock('@tanstack/react-start/server', () => ({ getRequestHeader: vi.fn() }))
vi.mock('@/ui/shared/contexts/auth-context', async () => {
  const { createContext } = await import('react')
  return { AuthContext: createContext<unknown>(null) }
})

vi.mock('@/ui/analytics/hooks/use-sales-analytics-query', () => ({
  useSalesAnalyticsQuery: vi.fn(() => ({ refetch: vi.fn() })),
}))
vi.mock('@/ui/analytics/hooks/use-stock-attention-query', () => ({
  useStockAttentionQuery: vi.fn(() => ({ refetch: vi.fn() })),
}))

const signedInWrapper = ({ children }: PropsWithChildren) =>
  createElement(
    AuthContext.Provider,
    {
      value: { account: { establishmentId: 'establishment-id' } } as never,
    },
    children,
  )

const salesRefetch = vi.fn().mockResolvedValue(undefined)
const stockRefetch = vi.fn().mockResolvedValue(undefined)

describe('useDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useSalesAnalyticsQuery).mockReturnValue({
      data: undefined,
      error: null,
      isLoading: false,
      isRefreshing: false,
      isStale: false,
      refetch: salesRefetch,
    })
    vi.mocked(useStockAttentionQuery).mockReturnValue({
      data: undefined,
      error: null,
      isLoading: false,
      isRefreshing: false,
      isStale: false,
      refetch: stockRefetch,
    })
  })

  it('keeps the dashboard default period at thirty local days', async () => {
    const { result } = renderHook(() => useDashboardPage())
    expect(result.current.period).toBe('last-30-days')

    act(() => result.current.setPeriod('today'))
    expect(result.current.period).toBe('today')
    expect(useSalesAnalyticsQuery).toHaveBeenLastCalledWith('today')
  })

  it('refreshes sales and stock together', async () => {
    const { result } = renderHook(() => useDashboardPage())
    await act(async () => {
      await result.current.refresh()
    })
    expect(salesRefetch).toHaveBeenCalledOnce()
    expect(stockRefetch).toHaveBeenCalledOnce()
  })

  it('logs only the bounded privacy-safe interaction envelope', async () => {
    serverFunction.received = []
    const { result } = renderHook(() => useDashboardPage(), { wrapper: signedInWrapper })

    await act(async () => result.current.setPeriod('today'))

    expect(serverFunction.received).toContainEqual({
      tenantId: 'establishment-id',
      event: 'period-changed',
      period: 'today',
      target: 'dashboard',
      source: 'ui',
    })
    expect(() =>
      serverFunction.validate?.({
        tenantId: 'establishment-id',
        event: 'period-changed',
        payload: 'private-order-data',
      }),
    ).toThrow()
  })
})
