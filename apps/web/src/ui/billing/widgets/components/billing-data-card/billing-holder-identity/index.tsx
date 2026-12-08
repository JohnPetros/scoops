import type { BillingProfile } from '@scoops/core/billing/domain/entities'
import { BillingHolderType } from '@scoops/core/billing/domain/structures'

import { BILLING_HOLDER_COPY } from '@/ui/billing/constants/billing-copy'
import { maskTaxId } from '@/ui/billing/utils/billing-input-masks'
import { cn } from '@/ui/shared/lib/utils'
import { Icon } from '@/ui/shared/widgets/components/icon'

export type BillingHolderIdentityProps = {
  billingProfile: BillingProfile
  isCompact: boolean
}

export const BillingHolderIdentity = ({
  billingProfile,
  isCompact,
}: BillingHolderIdentityProps) => {
  const { holderType, holderName, taxId, billingEmail } = billingProfile
  const taxIdLine = `${BILLING_HOLDER_COPY[holderType].taxIdLabel} ${maskTaxId(holderType, taxId)}`
  const detailClassName = cn(
    'text-xs font-semibold text-muted-foreground',
    isCompact && 'sm:inline',
  )

  return (
    <div className='flex min-w-0 items-center gap-3'>
      <span
        className={cn(
          'grid shrink-0 place-items-center rounded-[10px]',
          isCompact
            ? 'hidden size-9 bg-muted text-muted-foreground sm:grid'
            : 'size-10 bg-accent text-primary',
        )}
      >
        <Icon
          className={isCompact ? 'size-4' : 'size-[18px]'}
          name={holderType === BillingHolderType.Company ? 'building-2' : 'user-round'}
        />
      </span>
      <div
        className={cn(
          'flex min-w-0 flex-col gap-0.5',
          isCompact && 'py-1.5 sm:block sm:py-2',
        )}
      >
        <p className='text-[13px] font-extrabold text-foreground sm:block'>
          {holderName}
        </p>
        <p className={detailClassName}>{taxIdLine}</p>
        {isCompact ? (
          <span
            aria-hidden='true'
            className='hidden text-xs text-muted-foreground sm:inline'
          >
            {' · '}
          </span>
        ) : null}
        <p className={cn(detailClassName, '[overflow-wrap:anywhere]')}>{billingEmail}</p>
      </div>
    </div>
  )
}
