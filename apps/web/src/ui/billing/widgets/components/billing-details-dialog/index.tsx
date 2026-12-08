import { FormProvider } from 'react-hook-form'
import type { BillingProfile } from '@scoops/core/billing/domain/entities'

import { Dialog } from '@/ui/shadcn/dialog'
import { Icon } from '@/ui/shared/widgets/components/icon'
import { BillingDialogActions } from '@/ui/billing/widgets/components/billing-dialog-actions'
import {
  BillingDialogLayout,
  type BillingDialogLayoutProps,
} from '@/ui/billing/widgets/components/billing-dialog-layout'

import { BillingAddressSection } from './billing-address-section'
import { BillingHolderSection } from './billing-holder-section'
import { BillingHolderTypeField } from './billing-holder-type-field'
import { useBillingDetailsDialog } from './use-billing-details-dialog'

export type BillingDetailsDialogProps = {
  open: boolean
  billingProfile?: BillingProfile | null
  finalFocus?: BillingDialogLayoutProps['finalFocus']
  onSaved: (billingProfile: BillingProfile) => void
  onClose: () => void
}

const SAVING_LABEL = 'Salvando…'

export const BillingDetailsDialog = ({
  finalFocus,
  onClose,
  onSaved,
  open,
  billingProfile,
}: BillingDetailsDialogProps) => {
  const {
    form,
    isFirstEntry,
    copy,
    saveErrorMessage,
    isSaving,
    handleOpenChange,
    handleClose,
    handleSubmit,
  } = useBillingDetailsDialog({ open, billingProfile, onSaved, onClose })
  const submitLabel = isFirstEntry ? copy.continueLabel : copy.saveLabel

  return (
    <Dialog disablePointerDismissal onOpenChange={handleOpenChange} open={open}>
      <FormProvider {...form}>
        <BillingDialogLayout
          alertMessage={saveErrorMessage}
          closeLabel={copy.closeLabel}
          description={isFirstEntry ? copy.firstEntryDescription : copy.editDescription}
          finalFocus={finalFocus}
          footer={
            <BillingDialogActions
              isBusy={isSaving}
              leadingIcon={isFirstEntry || isSaving ? undefined : 'check'}
              onSecondary={handleClose}
              secondaryLabel={copy.cancelLabel}
              submitLabel={isSaving ? SAVING_LABEL : submitLabel}
              trailingIcon={isFirstEntry && !isSaving ? 'arrow' : undefined}
            />
          }
          icon='file-text'
          isBusy={isSaving}
          onSubmit={handleSubmit}
          title={copy.title}
        >
          <BillingHolderTypeField />
          <BillingHolderSection />
          <BillingAddressSection />
          <div className='flex items-start gap-2.5 rounded-xl bg-info-soft px-3.5 py-3 text-info'>
            <Icon className='mt-px size-4 shrink-0' name='info' />
            <p className='text-xs leading-[1.45] font-semibold'>
              {isFirstEntry ? copy.firstEntryNote : copy.editNote}
            </p>
          </div>
        </BillingDialogLayout>
      </FormProvider>
    </Dialog>
  )
}
