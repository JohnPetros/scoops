import type { BillingProfile } from '@scoops/core/billing/domain/entities'
import type { PaymentMethodType } from '@scoops/core/billing/domain/structures'

import { Dialog } from '@/ui/shadcn/dialog'
import { BillingDataCard } from '@/ui/billing/widgets/components/billing-data-card'
import { BillingDialogActions } from '@/ui/billing/widgets/components/billing-dialog-actions'
import {
  BillingDialogLayout,
  type BillingDialogLayoutProps,
} from '@/ui/billing/widgets/components/billing-dialog-layout'
import { BillingInlineAlert } from '@/ui/billing/widgets/components/billing-inline-alert'

import { AcceptanceField } from './acceptance-field'
import { PaymentMethodField } from './payment-method-field'
import { PlanSummary } from './plan-summary'
import { SecurePaymentNote } from './secure-payment-note'
import { useCheckoutSummaryDialog } from './use-checkout-summary-dialog'

export type CheckoutSummaryDialogProps = {
  open: boolean
  billingProfile: BillingProfile
  monthlyPrice: number
  initialPaymentMethod?: PaymentMethodType
  trialEndsAt?: Date
  timeZone?: string
  finalFocus?: BillingDialogLayoutProps['finalFocus']
  onEditBillingData: (paymentMethod: PaymentMethodType) => void
  onClose: () => void
}

export const CheckoutSummaryDialog = ({
  billingProfile,
  finalFocus,
  monthlyPrice,
  timeZone,
  trialEndsAt,
  ...params
}: CheckoutSummaryDialogProps) => {
  const {
    copy,
    paymentMethod,
    isTermsAccepted,
    acceptanceError,
    alertMessage,
    rejectedDataMessage,
    isStartingCheckout,
    acceptanceRef,
    acceptanceFieldRef,
    handlePaymentMethodChange,
    handleTermsAcceptedChange,
    handleOpenChange,
    handleClose,
    handleEditBillingData,
    handleSubmit,
  } = useCheckoutSummaryDialog(params)

  return (
    <Dialog onOpenChange={handleOpenChange} open={params.open}>
      <BillingDialogLayout
        alertMessage={alertMessage}
        closeLabel={copy.closeLabel}
        description={copy.description}
        finalFocus={finalFocus}
        footer={
          <BillingDialogActions
            isBusy={isStartingCheckout}
            leadingIcon={isStartingCheckout ? 'loader' : 'arrow-up-right'}
            onSecondary={handleClose}
            secondaryLabel={copy.backLabel}
            submitLabel={isStartingCheckout ? copy.submittingLabel : copy.submitLabel}
          />
        }
        icon='shield-check'
        isBusy={isStartingCheckout}
        onSubmit={handleSubmit}
        title={copy.title}
      >
        <PlanSummary
          monthlyPrice={monthlyPrice}
          timeZone={timeZone}
          trialEndsAt={trialEndsAt}
        />
        <PaymentMethodField
          isDisabled={isStartingCheckout}
          onValueChange={handlePaymentMethodChange}
          value={paymentMethod}
        />
        <BillingInlineAlert message={rejectedDataMessage} />
        <BillingDataCard
          billingProfile={billingProfile}
          isEditDisabled={isStartingCheckout}
          onEdit={handleEditBillingData}
          variant='summary'
        />
        <SecurePaymentNote />
        <AcceptanceField
          checkboxRef={acceptanceRef}
          error={acceptanceError}
          fieldRef={acceptanceFieldRef}
          isChecked={isTermsAccepted}
          isDisabled={isStartingCheckout}
          onCheckedChange={handleTermsAcceptedChange}
        />
      </BillingDialogLayout>
    </Dialog>
  )
}
