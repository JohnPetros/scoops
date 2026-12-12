import { Button } from '@/ui/shadcn/button'
import { cn } from '@/ui/shared/lib/utils'
import { Icon, type IconName } from '@/ui/shared/widgets/components/icon'

export type BillingDialogActionsProps = {
  secondaryLabel: string
  submitLabel: string
  isBusy: boolean
  tone?: 'primary' | 'danger'
  leadingIcon?: IconName
  trailingIcon?: IconName
  onSecondary: () => void
}

export const BillingDialogActions = ({
  isBusy,
  leadingIcon,
  onSecondary,
  secondaryLabel,
  submitLabel,
  tone = 'primary',
  trailingIcon,
}: BillingDialogActionsProps) => {
  const isDanger = tone === 'danger'

  return (
    <>
      <Button
        className='h-12 w-full shrink-0 rounded-[10px] text-sm font-bold sm:h-10 sm:w-auto sm:px-5 sm:text-[13px]'
        disabled={isBusy}
        onClick={onSecondary}
        type='button'
        variant='outline'
      >
        {secondaryLabel}
      </Button>
      <Button
        className={cn(
          'h-12 w-full shrink-0 gap-1.5 rounded-[10px] text-sm font-bold sm:h-10 sm:w-auto sm:px-5 sm:text-[13px]',
          isDanger ? 'shadow-destructive' : 'shadow-primary',
        )}
        color={isDanger ? 'danger' : undefined}
        disabled={isBusy}
        focusableWhenDisabled
        type='submit'
        variant={isDanger ? null : 'default'}
      >
        {leadingIcon ? (
          <Icon
            className={leadingIcon === 'loader' ? 'size-3.5 animate-spin' : 'size-3.5'}
            name={leadingIcon}
          />
        ) : null}
        {submitLabel}
        {trailingIcon ? <Icon className='size-3.5' name={trailingIcon} /> : null}
      </Button>
    </>
  )
}
