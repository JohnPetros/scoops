import { useEffect, useState } from 'react'
import { SubscriptionStatus } from '@scoops/core/billing/domain/structures'
import { UserProfile } from '@scoops/core/identity/domain/structures'

import { useSubscriptionSummaryQuery } from '@/ui/billing/hooks/use-subscription-summary-query'
import { useEstablishmentSettingsQuery } from '@/ui/identity/hooks/use-establishment-settings-query'
import { useAuthContext } from '@/ui/shared/hooks/use-auth-context'
import { useFormatDate } from '@/ui/shared/hooks/use-format-date'

const DAY_IN_MS = 24 * 60 * 60 * 1000
const TRIAL_BANNER_WINDOW_IN_MS = 7 * DAY_IN_MS
// Bounds the staleness after a suspended tab delays the timer.
const MAX_CLOCK_DELAY_IN_MS = 60 * 1000

// Renders again when the window opens, the day count drops or the trial ends.
function useRenderAtTrialBoundaries(trialEndsAt: number | undefined) {
  const [, setRenderedAt] = useState(0)

  useEffect(() => {
    if (trialEndsAt === undefined) return

    const endsAt = trialEndsAt
    let timeout: ReturnType<typeof setTimeout> | undefined

    function scheduleNextRender() {
      const remaining = endsAt - Date.now()
      if (remaining <= 0) return

      const untilNextDay = remaining % DAY_IN_MS || DAY_IN_MS
      timeout = setTimeout(
        () => {
          setRenderedAt(Date.now())
          scheduleNextRender()
        },
        Math.min(untilNextDay, MAX_CLOCK_DELAY_IN_MS),
      )
    }

    scheduleNextRender()

    return () => clearTimeout(timeout)
  }, [trialEndsAt])
}

export function useTrialBanner() {
  const { account } = useAuthContext()
  const isManager = account?.profile === UserProfile.Manager
  const { subscription } = useSubscriptionSummaryQuery({ isEnabled: isManager })
  const formatDate = useFormatDate()

  // A disabled query still returns cached data, so the profile is checked again.
  const trialEndsAt =
    isManager && subscription?.status === SubscriptionStatus.Trial
      ? subscription.trialEndsAt?.getTime()
      : undefined
  useRenderAtTrialBoundaries(trialEndsAt)

  const remainingInMs = trialEndsAt === undefined ? 0 : trialEndsAt - Date.now()
  const isInWindow = remainingInMs > 0 && remainingInMs <= TRIAL_BANNER_WINDOW_IN_MS
  const remainingDays = Math.ceil(remainingInMs / DAY_IN_MS)

  const { settings } = useEstablishmentSettingsQuery({ isEnabled: isInWindow })
  const timeZone = settings?.establishment.timeZone

  const trialEndDate =
    trialEndsAt !== undefined && isInWindow && timeZone
      ? formatDate(new Date(trialEndsAt), {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone,
        })
      : null

  return {
    isVisible: trialEndDate !== null,
    remainingDaysLabel: remainingDays === 1 ? '1 dia' : `${remainingDays} dias`,
    trialEndDate,
  }
}
