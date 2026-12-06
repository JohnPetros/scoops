import type { PropsWithChildren, Ref } from 'react'

import { cn } from '@/ui/shared/lib/utils'
import { Icon, type IconName } from '@/ui/shared/widgets/components/icon'

const TONE_CLASS_NAMES = {
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
} as const

export type BillingStatusPanelProps = PropsWithChildren<{
  description: string
  icon: IconName
  role: 'alert' | 'status'
  title: string
  tone: keyof typeof TONE_CLASS_NAMES
  contentRef?: Ref<HTMLDivElement>
}>

export const BillingStatusPanel = ({
  children,
  contentRef,
  description,
  icon,
  role,
  title,
  tone,
}: BillingStatusPanelProps) => {
  return (
    <section className='flex flex-1 items-center justify-center rounded-2xl border bg-card px-1 py-3 sm:rounded-[18px] sm:px-5 sm:py-8'>
      <div
        aria-live={role === 'status' ? 'polite' : undefined}
        // The padding keeps the focus outline clear of the content.
        className='flex w-full max-w-[592px] flex-col items-center gap-4 rounded-xl p-4 text-center sm:gap-[18px]'
        ref={contentRef}
        role={role}
        tabIndex={-1}
      >
        <span
          className={cn(
            'flex size-[52px] items-center justify-center rounded-[14px] sm:size-14 sm:rounded-2xl',
            TONE_CLASS_NAMES[tone],
          )}
        >
          <Icon className='size-6 sm:size-[26px]' name={icon} />
        </span>
        <div className='flex flex-col gap-2'>
          <h2 className='text-[21px] font-black text-foreground sm:text-2xl'>{title}</h2>
          <p className='text-[13px] font-semibold leading-[1.55] text-muted-foreground sm:text-sm'>
            {description}
          </p>
        </div>
        {children}
      </div>
    </section>
  )
}
