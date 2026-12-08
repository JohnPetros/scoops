import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CHECKOUT_SUMMARY_COPY } from '@/ui/billing/constants/billing-copy'

import { usePlanSummary, type UsePlanSummaryParams } from '../use-plan-summary'

const TIME_ZONE = 'America/Sao_Paulo'

function createParams(
  overrides: Partial<UsePlanSummaryParams> = {},
): UsePlanSummaryParams {
  return { monthlyPrice: 99.9, timeZone: TIME_ZONE, ...overrides }
}

function normalizeSpaces(value: string) {
  return value.replace(/ /g, ' ')
}

describe('usePlanSummary', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-05T13:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('exposes the summary copy and the formatted monthly price', () => {
    const { result } = renderHook(() => usePlanSummary(createParams()))

    expect(result.current.copy).toBe(CHECKOUT_SUMMARY_COPY)
    expect(normalizeSpaces(result.current.monthlyPrice)).toBe('R$ 99,90')
  })

  it('charges again on the same day of the next month', () => {
    const { result } = renderHook(() => usePlanSummary(createParams()))

    expect(result.current.nextChargeDate).toBe('5 jul')
  })

  it('uses the calendar day of the shop time zone around midnight', () => {
    vi.setSystemTime(new Date('2026-06-05T02:00:00.000Z'))
    const { result: beforeMidnight } = renderHook(() => usePlanSummary(createParams()))

    vi.setSystemTime(new Date('2026-06-05T04:00:00.000Z'))
    const { result: afterMidnight } = renderHook(() => usePlanSummary(createParams()))

    expect(beforeMidnight.current.nextChargeDate).toBe('4 jul')
    expect(afterMidnight.current.nextChargeDate).toBe('5 jul')
  })

  it('clamps the next charge to the last day of a shorter next month', () => {
    vi.setSystemTime(new Date('2026-01-31T12:00:00.000Z'))

    const { result } = renderHook(() => usePlanSummary(createParams()))

    expect(result.current.nextChargeDate).toBe('28 fev')
  })

  it('describes the remaining trial days only while a trial end date is given', () => {
    const { result: withTrial } = renderHook(() =>
      usePlanSummary(createParams({ trialEndsAt: new Date('2026-06-15T13:00:00.000Z') })),
    )
    const { result: withoutTrial } = renderHook(() => usePlanSummary(createParams()))

    expect(withTrial.current.trialRemainingLabel).toBe('Termina hoje (faltavam 10 dias)')
    expect(withoutTrial.current.trialRemainingLabel).toBeUndefined()
  })

  it('counts a trial that ends within a day as one remaining day and never goes negative', () => {
    const { result: endingSoon } = renderHook(() =>
      usePlanSummary(createParams({ trialEndsAt: new Date('2026-06-05T20:00:00.000Z') })),
    )
    const { result: ended } = renderHook(() =>
      usePlanSummary(createParams({ trialEndsAt: new Date('2026-06-01T13:00:00.000Z') })),
    )

    expect(endingSoon.current.trialRemainingLabel).toBe('Termina hoje (faltavam 1 dia)')
    expect(ended.current.trialRemainingLabel).toBe('Termina hoje (faltavam 0 dias)')
  })
})
