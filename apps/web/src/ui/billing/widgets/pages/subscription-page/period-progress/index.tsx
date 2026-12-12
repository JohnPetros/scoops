import { cn } from '@/ui/shared/lib/utils'

const TONE_CLASS_NAMES = {
  primary: {
    endLabel: '',
    bar: '[&::-moz-progress-bar]:bg-primary [&::-webkit-progress-value]:bg-primary',
  },
  warning: {
    endLabel: 'font-extrabold text-warning',
    bar: '[&::-moz-progress-bar]:bg-[var(--warning-vivid)] [&::-webkit-progress-value]:bg-[var(--warning-vivid)]',
  },
} as const

export type PeriodProgressProps = {
  endLabel: string
  percentage: number
  startLabel: string
  tone?: keyof typeof TONE_CLASS_NAMES
}

export const PeriodProgress = ({
  endLabel,
  percentage,
  startLabel,
  tone = 'primary',
}: PeriodProgressProps) => {
  return (
    <div className='flex flex-col gap-[7px] sm:gap-2'>
      <div className='flex flex-wrap justify-between gap-x-3 gap-y-1 text-[11px] font-bold text-muted-foreground'>
        <span>{startLabel}</span>
        <span className={TONE_CLASS_NAMES[tone].endLabel}>{endLabel}</span>
      </div>
      <progress
        aria-label='Progresso do período'
        className={cn(
          'block h-[7px] w-full appearance-none overflow-hidden rounded-full border-0 bg-[var(--border-soft)] [&::-webkit-progress-bar]:bg-[var(--border-soft)] [&::-webkit-progress-value]:rounded-full',
          TONE_CLASS_NAMES[tone].bar,
        )}
        max={100}
        value={percentage}
      />
    </div>
  )
}
