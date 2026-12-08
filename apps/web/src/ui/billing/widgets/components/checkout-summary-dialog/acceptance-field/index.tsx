import type { Ref } from 'react'

import { CHECKOUT_SUMMARY_COPY } from '@/ui/billing/constants/billing-copy'
import { Checkbox } from '@/ui/shadcn/checkbox'
import { Label } from '@/ui/shadcn/label'
import { cn } from '@/ui/shared/lib/utils'
import { Anchor } from '@/ui/shared/widgets/components/anchor'
import { Icon } from '@/ui/shared/widgets/components/icon'

const ERROR_ID = 'checkout-summary-acceptance-error'
const LINK_CLASS_NAME =
  'font-extrabold text-primary underline underline-offset-[3px] max-sm:relative max-sm:inline-block max-sm:before:absolute max-sm:before:inset-x-0 max-sm:before:content-[""]'
const FIRST_LINK_TAP_AREA_CLASS_NAME = 'max-sm:before:-top-3.5 max-sm:before:bottom-0'
const SECOND_LINK_TAP_AREA_CLASS_NAME = 'max-sm:before:top-0 max-sm:before:-bottom-3.5'

export type AcceptanceFieldProps = {
  isChecked: boolean
  isDisabled: boolean
  error?: string
  checkboxRef: Ref<HTMLElement>
  fieldRef: Ref<HTMLDivElement>
  onCheckedChange: (isChecked: boolean) => void
}

export const AcceptanceField = ({
  checkboxRef,
  error,
  fieldRef,
  isChecked,
  isDisabled,
  onCheckedChange,
}: AcceptanceFieldProps) => {
  return (
    <div className='flex scroll-mb-4 flex-col gap-2' ref={fieldRef}>
      <Label
        className={cn(
          'min-h-12 items-start gap-3 rounded-xl border bg-card px-3.5 py-3.5 text-[13px] leading-normal font-semibold text-foreground select-auto sm:px-4',
          error && 'border-danger-border! bg-danger-bg',
        )}
      >
        <Checkbox
          aria-describedby={error ? ERROR_ID : undefined}
          aria-invalid={Boolean(error)}
          checked={isChecked}
          className='mt-px size-[22px] rounded-md border-2 border-muted-foreground! focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-primary sm:size-5 aria-invalid:border-danger!'
          data-focus-ring='delegated'
          disabled={isDisabled}
          onCheckedChange={onCheckedChange}
          ref={checkboxRef}
        />
        <span className='leading-[1.6] sm:leading-normal'>
          {CHECKOUT_SUMMARY_COPY.acceptanceBeforeTerms}
          <Anchor
            className={cn(LINK_CLASS_NAME, FIRST_LINK_TAP_AREA_CLASS_NAME)}
            rel='noopener noreferrer'
            route='termsOfUse'
            target='_blank'
          >
            {CHECKOUT_SUMMARY_COPY.acceptanceTermsLabel}
          </Anchor>
          {CHECKOUT_SUMMARY_COPY.acceptanceBetween}
          <Anchor
            className={cn(LINK_CLASS_NAME, SECOND_LINK_TAP_AREA_CLASS_NAME)}
            rel='noopener noreferrer'
            route='privacyPolicy'
            target='_blank'
          >
            {CHECKOUT_SUMMARY_COPY.acceptancePrivacyLabel}
          </Anchor>
          {CHECKOUT_SUMMARY_COPY.acceptanceAfterPrivacy}
        </span>
      </Label>
      {error ? (
        <p
          className='flex items-start gap-1.5 px-1 text-xs leading-[1.4] font-bold text-danger'
          id={ERROR_ID}
          role='alert'
        >
          <Icon className='mt-px size-3.5 shrink-0' name='triangle-alert' />
          {error}
        </p>
      ) : null}
    </div>
  )
}
