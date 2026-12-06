import { cn } from '@/ui/shared/lib/utils'

export type TrialProgressProps = {
  endDay: string
  isEnding: boolean
  percentage: number
  remainingDays: string
  remainingDaysSuffix: string
  startDay: string
}

export const TrialProgress = ({
  endDay,
  isEnding,
  percentage,
  remainingDays,
  remainingDaysSuffix,
  startDay,
}: TrialProgressProps) => {
  return (
    <div className='flex flex-col gap-[7px] sm:gap-2'>
      <div className='flex flex-wrap justify-between gap-x-3 gap-y-1 text-[11px] font-bold text-muted-foreground'>
        <span>
          <span className='sm:hidden'>Início</span>
          <span className='hidden sm:inline'>Teste iniciado em</span> {startDay}
        </span>
        <span className={cn(isEnding && 'font-extrabold text-[var(--warning-vivid)]')}>
          Termina <span className='hidden sm:inline'>em </span>
          {endDay} · {remainingDays}
          <span className='hidden sm:inline'> {remainingDaysSuffix}</span>
        </span>
      </div>
      <progress
        aria-label='Progresso do teste'
        className={cn(
          'block h-[7px] w-full appearance-none overflow-hidden rounded-full border-0 bg-[var(--border-soft)]',
          '[&::-webkit-progress-bar]:bg-[var(--border-soft)] [&::-webkit-progress-value]:rounded-full',
          isEnding
            ? '[&::-moz-progress-bar]:bg-[var(--warning-vivid)] [&::-webkit-progress-value]:bg-[var(--warning-vivid)]'
            : '[&::-moz-progress-bar]:bg-info [&::-webkit-progress-value]:bg-info',
        )}
        max={100}
        value={percentage}
      />
    </div>
  )
}
