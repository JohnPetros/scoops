import { Skeleton } from '@/ui/shadcn/skeleton'

export type BillingLoadingStateProps = {
  label: string
}

export const BillingLoadingState = ({ label }: BillingLoadingStateProps) => {
  return (
    <div className='flex flex-col gap-[18px]' role='status'>
      <span className='sr-only'>{label}</span>
      <Skeleton className='h-14 w-full max-w-sm' />
      <Skeleton className='h-[230px] w-full rounded-2xl' />
    </div>
  )
}
