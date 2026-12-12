import type { BillingProfile } from '@scoops/core/billing/domain/entities'

import { BILLING_DATA_TITLE } from '@/ui/billing/constants/billing-copy'
import { cn } from '@/ui/shared/lib/utils'

import { BillingDataEditButton } from './billing-data-edit-button'
import { BillingHolderIdentity } from './billing-holder-identity'

export type BillingDataCardProps = {
  billingProfile: BillingProfile
  variant: 'summary' | 'page'
  editAppearance?: 'link' | 'outline'
  isEditDisabled?: boolean
  // The card offers no edit without it.
  onEdit?: () => void
}

export const BillingDataCard = ({
  billingProfile,
  editAppearance = 'outline',
  isEditDisabled = false,
  onEdit,
  variant,
}: BillingDataCardProps) => {
  const isSummary = variant === 'summary'
  const editButton = onEdit ? (
    <BillingDataEditButton
      appearance={isSummary ? 'link' : editAppearance}
      isDisabled={isEditDisabled}
      onEdit={onEdit}
    />
  ) : null

  return (
    <section
      aria-label={BILLING_DATA_TITLE}
      className={cn(
        'flex flex-col bg-card',
        isSummary
          ? 'rounded-xl border px-3.5 py-1.5 sm:px-4'
          : 'min-w-0 gap-3.5 rounded-[14px] border p-5',
      )}
    >
      {isSummary ? null : (
        <div className='flex items-center justify-between gap-3'>
          <h2 className='text-base font-black text-foreground'>{BILLING_DATA_TITLE}</h2>
          {editButton}
        </div>
      )}
      <div className='flex items-center justify-between gap-3'>
        <BillingHolderIdentity billingProfile={billingProfile} isCompact={isSummary} />
        {isSummary ? editButton : null}
      </div>
    </section>
  )
}
