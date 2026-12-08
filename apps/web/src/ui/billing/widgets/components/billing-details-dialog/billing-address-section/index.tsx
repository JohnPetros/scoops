import { BillingLocalityFields } from '../billing-locality-fields'
import { BillingTextField } from '../billing-text-field'
import { useBillingAddressSection } from './use-billing-address-section'

const SECTION_TITLE_ID = 'billing-details-address-section'

export const BillingAddressSection = () => {
  const { copy, handlePostalCodeChange } = useBillingAddressSection()

  return (
    <section aria-labelledby={SECTION_TITLE_ID} className='flex flex-col gap-2.5'>
      <h3
        className='text-[11px] font-extrabold tracking-[0.7px] text-muted-foreground'
        id={SECTION_TITLE_ID}
      >
        {copy.addressSectionLabel}
      </h3>
      <div className='grid gap-3 sm:grid-cols-[150px_minmax(0,1fr)]'>
        <BillingTextField
          inputProps={{
            autoComplete: 'postal-code',
            inputMode: 'numeric',
            onChange: handlePostalCodeChange,
            placeholder: copy.postalCodePlaceholder,
          }}
          label={copy.postalCodeLabel}
          name='address.postalCode'
        />
        <BillingTextField
          inputProps={{
            autoComplete: 'address-line1',
            placeholder: copy.streetPlaceholder,
          }}
          label={copy.streetLabel}
          name='address.street'
        />
      </div>
      <div className='grid gap-3 sm:grid-cols-[150px_minmax(0,1fr)]'>
        <BillingTextField
          inputProps={{ autoComplete: 'off', placeholder: copy.numberPlaceholder }}
          label={copy.numberLabel}
          name='address.number'
        />
        <BillingTextField
          inputProps={{
            autoComplete: 'address-line2',
            placeholder: copy.complementPlaceholder,
          }}
          label={
            <>
              {copy.complementLabel}{' '}
              <span className='font-semibold text-muted-foreground'>
                {copy.complementOptionalSuffix}
              </span>
            </>
          }
          name='address.complement'
        />
      </div>
      <BillingLocalityFields />
    </section>
  )
}
