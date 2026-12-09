export type PeriodProgressProps = {
  endLabel: string
  percentage: number
  startLabel: string
}

export const PeriodProgress = ({
  endLabel,
  percentage,
  startLabel,
}: PeriodProgressProps) => {
  return (
    <div className='flex flex-col gap-[7px] sm:gap-2'>
      <div className='flex flex-wrap justify-between gap-x-3 gap-y-1 text-[11px] font-bold text-muted-foreground'>
        <span>{startLabel}</span>
        <span>{endLabel}</span>
      </div>
      <progress
        aria-label='Progresso do período'
        className='block h-[7px] w-full appearance-none overflow-hidden rounded-full border-0 bg-[var(--border-soft)] [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-[var(--border-soft)] [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary'
        max={100}
        value={percentage}
      />
    </div>
  )
}
