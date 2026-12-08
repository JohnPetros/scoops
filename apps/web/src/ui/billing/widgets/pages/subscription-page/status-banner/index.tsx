import type { ReactNode, Ref } from 'react'

import { Button } from '@/ui/shadcn/button'
import { cn } from '@/ui/shared/lib/utils'
import { Icon, type IconName } from '@/ui/shared/widgets/components/icon'

const TONE_CLASS_NAMES = {
  danger: {
    banner: 'border-danger-border! bg-danger-bg',
    title: 'text-danger',
    icon: 'text-danger',
  },
  info: {
    banner: 'border-info/20! bg-info-soft',
    title: 'text-info',
    icon: 'text-info',
  },
  neutral: {
    banner: 'bg-card',
    title: 'text-foreground',
    icon: 'text-muted-foreground',
  },
  success: {
    banner: 'border-success/20! bg-success-soft',
    title: 'text-success',
    icon: 'text-success',
  },
  warning: {
    banner: 'border-warning/25! bg-warning-soft',
    title: 'text-warning',
    icon: 'text-warning',
  },
} as const

export type StatusBannerTone = keyof typeof TONE_CLASS_NAMES

export type StatusBannerProps = {
  tone: StatusBannerTone
  icon: IconName
  title: string
  description: string
  role: 'alert' | 'status'
  actions?: ReactNode
  dismissLabel?: string
  bannerRef?: Ref<HTMLElement>
  onDismiss?: () => void
}

export const StatusBanner = ({
  actions,
  bannerRef,
  description,
  dismissLabel,
  icon,
  onDismiss,
  role,
  title,
  tone,
}: StatusBannerProps) => {
  const toneClassNames = TONE_CLASS_NAMES[tone]

  return (
    <section
      aria-live={role === 'status' ? 'polite' : undefined}
      className={cn(
        'relative flex flex-col gap-3.5 rounded-[14px] border p-4 outline-none sm:flex-row sm:items-center sm:gap-4 sm:px-[18px] sm:py-[18px]',
        'focus-visible:ring-2 focus-visible:ring-ring/50',
        toneClassNames.banner,
      )}
      ref={bannerRef}
      role={role}
      tabIndex={-1}
    >
      <div
        className={cn(
          'flex min-w-0 flex-1 items-start gap-3',
          onDismiss && 'pr-9 sm:pr-0',
        )}
      >
        <span
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-xl bg-card',
            toneClassNames.icon,
          )}
        >
          <Icon className='size-5' name={icon} />
        </span>
        <div className='flex min-w-0 flex-1 flex-col gap-1'>
          <h2 className={cn('text-[15px] font-black', toneClassNames.title)}>{title}</h2>
          <p className='max-w-[620px] text-[13px] leading-normal font-semibold text-foreground'>
            {description}
          </p>
        </div>
      </div>
      {actions ? (
        <div className='flex shrink-0 flex-col items-stretch gap-2 sm:items-end sm:gap-1.5'>
          {actions}
        </div>
      ) : null}
      {onDismiss ? (
        <Button
          aria-label={dismissLabel}
          className='absolute top-1 right-1 size-11 shrink-0 rounded-lg text-muted-foreground sm:static sm:size-8'
          onClick={onDismiss}
          type='button'
          variant='ghost'
        >
          <Icon className='size-[18px] sm:size-4' name='x' />
        </Button>
      ) : null}
    </section>
  )
}
