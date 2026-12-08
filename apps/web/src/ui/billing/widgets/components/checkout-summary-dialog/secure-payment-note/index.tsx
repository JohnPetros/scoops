import { CHECKOUT_SUMMARY_COPY } from '@/ui/billing/constants/billing-copy'
import { Icon } from '@/ui/shared/widgets/components/icon'

export const SecurePaymentNote = () => {
  return (
    <div className='flex items-start gap-2.5 rounded-xl bg-info-soft px-3.5 py-3 text-info'>
      <Icon className='mt-px size-4 shrink-0' name='shield-check' />
      <p className='text-xs leading-[1.4] font-semibold'>
        {CHECKOUT_SUMMARY_COPY.securePaymentNote}
      </p>
    </div>
  )
}
