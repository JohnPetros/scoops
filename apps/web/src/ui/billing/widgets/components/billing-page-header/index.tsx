import type { PropsWithChildren } from 'react'

export type BillingPageHeaderProps = PropsWithChildren<{
  title: string
  subtitle: string
}>

export const BillingPageHeader = ({
  children,
  title,
  subtitle,
}: BillingPageHeaderProps) => {
  return (
    <header className='flex flex-col items-start gap-3.5 sm:flex-row sm:items-center sm:justify-between'>
      <div className='min-w-0'>
        <h1 className='text-[22px] font-black text-foreground sm:text-[26px]'>{title}</h1>
        <p className='mt-1 hidden text-[13px] font-medium text-muted-foreground sm:block'>
          {subtitle}
        </p>
      </div>
      {children}
    </header>
  )
}
