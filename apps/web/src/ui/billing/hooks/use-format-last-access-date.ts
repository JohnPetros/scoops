import { useFormatDate } from '@/ui/shared/hooks/use-format-date'

const DAY_IN_MS = 24 * 60 * 60 * 1000
// Access ends at midnight of the Asaas business calendar, not of the shop's timezone.
const ACCESS_END_TIME_ZONE = 'America/Sao_Paulo'
const LONG_DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}

export function useFormatLastAccessDate() {
  const formatDate = useFormatDate()

  // The last day of access is the day before the instant at which access ends.
  function formatLastAccessDate(accessEndsAt: Date, options = LONG_DATE_OPTIONS) {
    const lastAccessDay = new Date(accessEndsAt.getTime() - DAY_IN_MS)

    return formatDate(lastAccessDay, { ...options, timeZone: ACCESS_END_TIME_ZONE })
  }

  return formatLastAccessDate
}
