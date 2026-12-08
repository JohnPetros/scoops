import { BillingHolderType } from '@scoops/core/billing/domain/structures'

import { BillingTextField } from '../billing-text-field'
import { useBillingHolderSection } from './use-billing-holder-section'

const SECTION_TITLE_ID = 'billing-details-holder-section'

export const BillingHolderSection = () => {
  const { holderType, holderCopy, copy, handleTaxIdChange, handlePhoneChange } =
    useBillingHolderSection()

  return (
    <section aria-labelledby={SECTION_TITLE_ID} className='flex flex-col gap-2.5'>
      <h3
        className='text-[11px] font-extrabold tracking-[0.7px] text-muted-foreground'
        id={SECTION_TITLE_ID}
      >
        {copy.holderSectionLabel}
      </h3>
      <div className='grid gap-3 sm:grid-cols-[minmax(0,1fr)_190px]'>
        <BillingTextField
          inputProps={{
            autoComplete: 'organization',
            placeholder: holderCopy.holderNamePlaceholder,
          }}
          label={holderCopy.holderNameLabel}
          name='holderName'
        />
        <BillingTextField
          inputProps={{
            autoComplete: 'off',
            inputMode: holderType === BillingHolderType.Individual ? 'numeric' : 'text',
            onChange: handleTaxIdChange,
            placeholder: holderCopy.taxIdPlaceholder,
          }}
          label={holderCopy.taxIdLabel}
          name='taxId'
        />
      </div>
      <div className='grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px]'>
        <BillingTextField
          hint={copy.emailHint}
          inputProps={{
            autoComplete: 'email',
            inputMode: 'email',
            placeholder: copy.emailPlaceholder,
            type: 'email',
          }}
          label={copy.emailLabel}
          name='billingEmail'
        />
        <BillingTextField
          inputProps={{
            autoComplete: 'tel-national',
            inputMode: 'tel',
            onChange: handlePhoneChange,
            placeholder: copy.phonePlaceholder,
            type: 'tel',
          }}
          label={copy.phoneLabel}
          name='phone'
        />
      </div>
    </section>
  )
}
