import { SCHEDULED_CANCELLATION_COPY } from '@/ui/billing/constants/billing-copy'
import { Badge } from '@/ui/shadcn/badge'
import { cn } from '@/ui/shared/lib/utils'
import { Icon, type IconName } from '@/ui/shared/widgets/components/icon'

const TONE_CLASS_NAMES = {
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
} as const

export type SubscriptionStatusPillProps = {
  icon: IconName
  label: string
  tone: keyof typeof TONE_CLASS_NAMES
}

export const SCHEDULED_CANCELLATION_PILL: SubscriptionStatusPillProps = {
  icon: 'calendar-x',
  label: SCHEDULED_CANCELLATION_COPY.pillLabel,
  tone: 'warning',
}

export const SubscriptionStatusPill = ({
  icon,
  label,
  tone,
}: SubscriptionStatusPillProps) => {
  return (
    <Badge
      className={cn(
        'h-auto gap-2 border-0 px-3 py-[7px] font-extrabold',
        TONE_CLASS_NAMES[tone],
      )}
      variant='secondary'
    >
      <Icon className='size-[13px]!' name={icon} />
      {label}
    </Badge>
  )
}
