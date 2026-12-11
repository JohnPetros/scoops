import { BillingDialogActions } from '@/ui/billing/widgets/components/billing-dialog-actions'
import { BillingDialogLayout } from '@/ui/billing/widgets/components/billing-dialog-layout'
import { Dialog } from '@/ui/shadcn/dialog'
import { Icon } from '@/ui/shared/widgets/components/icon'

import { CancellationReasonField } from './cancellation-reason-field'
import { CancellationSummary } from './cancellation-summary'
import {
  type UseCancelSubscriptionDialogParams,
  useCancelSubscriptionDialog,
} from './use-cancel-subscription-dialog'

export type CancelSubscriptionDialogProps = UseCancelSubscriptionDialogParams

export const CancelSubscriptionDialog = (props: CancelSubscriptionDialogProps) => {
  const {
    copy,
    accessUntilTitle,
    warningMessage,
    pixWarningMessage,
    reason,
    alertMessage,
    isCancellingSubscription,
    handleReasonChange,
    handleOpenChange,
    handleClose,
    handleSubmit,
    resolveFinalFocus,
  } = useCancelSubscriptionDialog(props)

  return (
    <Dialog onOpenChange={handleOpenChange} open={props.open}>
      <BillingDialogLayout
        alertMessage={alertMessage}
        className='sm:max-w-[min(500px,calc(100%-2rem))]'
        closeLabel={copy.closeLabel}
        description={copy.description}
        finalFocus={resolveFinalFocus}
        footer={
          <BillingDialogActions
            isBusy={isCancellingSubscription}
            leadingIcon={isCancellingSubscription ? 'loader' : 'calendar-x'}
            onSecondary={handleClose}
            secondaryLabel={copy.keepLabel}
            submitLabel={
              isCancellingSubscription ? copy.confirmingLabel : copy.confirmLabel
            }
            tone='danger'
          />
        }
        icon='calendar-x'
        isBusy={isCancellingSubscription}
        onSubmit={handleSubmit}
        title={copy.title}
        tone='danger'
      >
        <CancellationSummary accessUntilTitle={accessUntilTitle} />
        <CancellationReasonField
          isDisabled={isCancellingSubscription}
          onValueChange={handleReasonChange}
          value={reason}
        />
        <div className='flex shrink-0 items-start gap-2.5 rounded-lg bg-danger-soft px-3.5 py-3 text-xs leading-[1.4] font-semibold text-danger'>
          <Icon className='size-[17px] shrink-0' name='triangle-alert' />
          <div className='flex min-w-0 flex-col gap-4'>
            <p>{warningMessage}</p>
            {pixWarningMessage ? <p>{pixWarningMessage}</p> : null}
          </div>
        </div>
      </BillingDialogLayout>
    </Dialog>
  )
}
