import { BillingStateField } from '../billing-state-field'
import { BillingTextField } from '../billing-text-field'
import { useBillingLocalityFields } from './use-billing-locality-fields'

export const BillingLocalityFields = () => {
  const { copy, stateValue, stateTriggerRef, stateError, handleStateChange } =
    useBillingLocalityFields()

  return (
    <div className='grid gap-3 sm:grid-cols-[150px_minmax(0,1fr)_80px]'>
      <BillingTextField
        inputProps={{ autoComplete: 'off' }}
        label={copy.neighborhoodLabel}
        name='address.neighborhood'
      />
      <BillingTextField
        inputProps={{ autoComplete: 'address-level2' }}
        label={copy.cityLabel}
        name='address.city'
      />
      <BillingStateField
        error={stateError}
        onValueChange={handleStateChange}
        triggerRef={stateTriggerRef}
        value={stateValue}
      />
    </div>
  )
}
