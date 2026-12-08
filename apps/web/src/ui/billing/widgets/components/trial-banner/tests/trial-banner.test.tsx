import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/constants/routes'
import type { AnchorProps } from '@/ui/shared/widgets/components/anchor'
import { TrialBanner } from '..'
import { useTrialBanner } from '../use-trial-banner'

vi.mock('@/ui/shared/widgets/components/anchor', () => ({
  Anchor: ({ children, route, search, ...props }: AnchorProps) => (
    <a
      href={`${ROUTES[route]}${search ? `?${new URLSearchParams(search as Record<string, string>)}` : ''}`}
      {...props}
    >
      {children}
    </a>
  ),
}))

vi.mock('../use-trial-banner', () => ({ useTrialBanner: vi.fn() }))

const useTrialBannerMock = vi.mocked(useTrialBanner)

describe('TrialBanner', () => {
  beforeEach(() => {
    useTrialBannerMock.mockReturnValue({
      isVisible: true,
      remainingDaysLabel: '7 dias',
      trialEndDate: '15 de junho de 2026',
    })
  })

  afterEach(() => {
    cleanup()
  })

  it('announces the days left and the end date as text', () => {
    render(<TrialBanner />)

    expect(screen.getByRole('status').textContent).toContain(
      'Seu teste termina em 7 dias, em 15 de junho de 2026.',
    )
  })

  it('links the subscribe action to the Subscription page checkout entry', () => {
    render(<TrialBanner />)

    expect(screen.getByRole('link', { name: 'Assinar agora' }).getAttribute('href')).toBe(
      `${ROUTES.subscription}?checkout=start`,
    )
  })

  it('writes the last day in the singular', () => {
    useTrialBannerMock.mockReturnValue({
      isVisible: true,
      remainingDaysLabel: '1 dia',
      trialEndDate: '15 de junho de 2026',
    })

    render(<TrialBanner />)

    expect(screen.getByRole('status').textContent).toContain(
      'Seu teste termina em 1 dia, em 15 de junho de 2026.',
    )
  })

  it('renders nothing outside the reminder window', () => {
    useTrialBannerMock.mockReturnValue({
      isVisible: false,
      remainingDaysLabel: '0 dias',
      trialEndDate: null,
    })

    const { container } = render(<TrialBanner />)

    expect(container.childElementCount).toBe(0)
  })
})
