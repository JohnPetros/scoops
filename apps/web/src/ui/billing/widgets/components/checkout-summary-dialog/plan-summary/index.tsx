import { usePlanSummary } from './use-plan-summary'

export type PlanSummaryProps = {
  monthlyPrice: number
  trialEndsAt?: Date
  timeZone?: string
}

export const PlanSummary = (props: PlanSummaryProps) => {
  const { copy, monthlyPrice, nextChargeDate, trialRemainingLabel } =
    usePlanSummary(props)
  const rows = [
    { label: copy.chargeTodayLabel, value: monthlyPrice },
    {
      label: copy.nextChargeLabel,
      value: `${nextChargeDate} · ${monthlyPrice}`,
    },
    ...(trialRemainingLabel
      ? [{ label: copy.trialLabel, value: trialRemainingLabel }]
      : []),
  ]

  return (
    <section className='flex flex-col gap-2.5 rounded-xl border border-border-soft bg-muted p-3.5 sm:p-4'>
      <div className='grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-[3px]'>
        <h3 className='text-[15px] font-extrabold text-foreground sm:text-base'>
          Scoops Completo
        </h3>
        <p className='col-start-2 row-start-1 flex items-end gap-1 whitespace-nowrap sm:row-span-2'>
          <span className='text-xl font-extrabold tracking-tight text-foreground sm:text-[22px]'>
            {monthlyPrice}
          </span>
          <span className='pb-[3px] text-[11px] font-bold text-muted-foreground sm:text-xs'>
            /mês
          </span>
        </p>
        <p className='col-span-2 text-xs font-semibold text-muted-foreground sm:col-span-1'>
          {copy.planConditions}
        </p>
      </div>
      <div className='h-px bg-border' />
      <dl className='flex flex-col gap-2.5'>
        {rows.map((row) => (
          <div
            className='flex items-baseline justify-between gap-3 text-[13px]'
            key={row.label}
          >
            <dt className='shrink-0 font-semibold text-muted-foreground'>{row.label}</dt>
            <dd className='text-right font-extrabold text-foreground'>{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
