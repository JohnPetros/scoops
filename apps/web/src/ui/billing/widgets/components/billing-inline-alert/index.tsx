import { Icon } from '@/ui/shared/widgets/components/icon'

export type BillingInlineAlertProps = {
  message: string
}

export const BillingInlineAlert = ({ message }: BillingInlineAlertProps) => {
  if (!message) return null

  return (
    <p
      className='flex items-start gap-1.5 text-[13px] leading-[1.4] font-bold text-danger'
      role='alert'
    >
      <Icon className='mt-px size-3.5 shrink-0' name='triangle-alert' />
      {message}
    </p>
  )
}
