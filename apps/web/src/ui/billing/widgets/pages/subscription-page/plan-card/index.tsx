import type { PropsWithChildren, ReactNode } from 'react'

import { cn } from '@/ui/shared/lib/utils'

export type PlanCardProps = PropsWithChildren<{
  aside: ReactNode
  cancellationNote?: string
  eyebrow: string
  hasConditions?: boolean
  monthlyPrice: string
  planName: string
}>

export const PlanCard = ({
  aside,
  cancellationNote,
  children,
  eyebrow,
  hasConditions = true,
  monthlyPrice,
  planName,
}: PlanCardProps) => {
  return (
    <section className='flex flex-col overflow-hidden rounded-2xl border bg-card sm:rounded-[18px] xl:min-h-[230px] xl:flex-row'>
      <div className='flex min-w-0 flex-1 flex-col justify-between gap-3 p-[18px] sm:px-[26px] sm:py-6'>
        <div className='grid gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:content-start'>
          <p className='text-[11px] font-black tracking-[1.2px] text-primary'>
            {eyebrow}
          </p>
          <h2 className='text-[21px] font-black text-foreground sm:text-2xl'>
            {planName}
          </h2>
          <p className='flex items-end gap-1 sm:col-start-2 sm:row-span-4 sm:row-start-1 sm:self-start'>
            <span className='text-[26px] font-black tracking-tight text-foreground sm:text-[31px]'>
              {monthlyPrice}
            </span>
            <span className='pb-1 text-xs font-bold text-muted-foreground sm:pb-1.5 sm:text-[13px]'>
              /mês
            </span>
          </p>
          {/* On mobile the cancellation line takes the place of the features line. */}
          <p
            className={cn(
              'text-[13px] font-medium text-muted-foreground',
              cancellationNote && 'hidden sm:block',
            )}
          >
            Todos os recursos · usuários, produtos, pedidos e movimentações ilimitados
          </p>
          {cancellationNote ? (
            <p className='text-[13px] font-medium text-muted-foreground sm:mt-1.5 sm:text-xs'>
              {cancellationNote}
            </p>
          ) : null}
          {hasConditions ? (
            <p className='text-xs font-semibold leading-[1.45] text-muted-foreground sm:mt-1.5'>
              Mensal · impostos inclusos · sem taxa de adesão, cancelamento ou por usuário
            </p>
          ) : null}
        </div>
        {children}
      </div>
      <div className='flex flex-col gap-2.5 border-t bg-accent px-[18px] py-4 sm:px-6 sm:py-[22px] xl:w-[330px] xl:shrink-0 xl:border-t-0 xl:border-l'>
        {aside}
      </div>
    </section>
  )
}
