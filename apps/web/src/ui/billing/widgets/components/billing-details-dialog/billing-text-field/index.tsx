import type { ComponentProps, ReactNode } from 'react'

import type { BillingDetailsFieldPath } from '@/ui/billing/utils/billing-details-form'
import { Input } from '@/ui/shadcn/input'
import { Label } from '@/ui/shadcn/label'
import { cn } from '@/ui/shared/lib/utils'
import { Icon } from '@/ui/shared/widgets/components/icon'

import { useBillingTextField } from './use-billing-text-field'

export type BillingTextFieldProps = {
  name: BillingDetailsFieldPath
  label: ReactNode
  hint?: string
  className?: string
  inputProps?: Omit<
    ComponentProps<typeof Input>,
    'id' | 'name' | 'aria-invalid' | 'aria-describedby'
  >
}

export const BillingTextField = ({
  className,
  hint,
  inputProps,
  label,
  name,
}: BillingTextFieldProps) => {
  const { inputId, hintId, errorId, error, describedBy, registration } =
    useBillingTextField({ name, hint })

  return (
    <div className={cn('flex min-w-0 flex-col gap-[7px]', className)}>
      <Label className='text-[13px] font-bold text-foreground' htmlFor={inputId}>
        {label}
      </Label>
      <Input
        aria-describedby={describedBy}
        aria-invalid={Boolean(error)}
        className='h-12 rounded-xl border-border bg-card px-3.5 text-sm font-bold placeholder:font-semibold aria-invalid:border-danger! aria-invalid:ring-0'
        id={inputId}
        {...registration}
        {...inputProps}
      />
      {hint ? (
        <p
          className='text-xs leading-[1.4] font-semibold text-muted-foreground'
          id={hintId}
        >
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          className='flex items-start gap-1.5 text-xs leading-[1.4] font-bold text-danger'
          id={errorId}
          role='alert'
        >
          <Icon className='mt-px size-3.5 shrink-0' name='triangle-alert' />
          {error}
        </p>
      ) : null}
    </div>
  )
}
