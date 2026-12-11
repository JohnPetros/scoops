import type {
  ComponentProps,
  FormEventHandler,
  PropsWithChildren,
  ReactNode,
} from 'react'

import { BillingInlineAlert } from '@/ui/billing/widgets/components/billing-inline-alert'
import { Button } from '@/ui/shadcn/button'
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/shadcn/dialog'
import { cn } from '@/ui/shared/lib/utils'
import { Icon, type IconName } from '@/ui/shared/widgets/components/icon'

export type BillingDialogLayoutProps = PropsWithChildren<{
  icon: IconName
  title: string
  description: string
  closeLabel: string
  isBusy: boolean
  footer: ReactNode
  alertMessage?: string
  tone?: 'primary' | 'danger'
  className?: string
  finalFocus?: ComponentProps<typeof DialogContent>['finalFocus']
  onSubmit: FormEventHandler<HTMLFormElement>
}>

export const BillingDialogLayout = ({
  alertMessage,
  children,
  className,
  closeLabel,
  description,
  finalFocus,
  footer,
  icon,
  isBusy,
  onSubmit,
  title,
  tone = 'primary',
}: BillingDialogLayoutProps) => {
  return (
    <DialogContent
      className={cn(
        'flex max-h-[calc(100dvh-12px)] flex-col gap-0 rounded-2xl shadow-dialog sm:max-h-[calc(100dvh-48px)] sm:max-w-[min(640px,calc(100%-2rem))] max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-[20px] max-sm:border-x-0 max-sm:border-b-0',
        className,
      )}
      finalFocus={finalFocus}
      showCloseButton={false}
    >
      <form className='flex min-h-0 flex-1 flex-col' noValidate onSubmit={onSubmit}>
        <div className='flex shrink-0 justify-center pt-2.5 sm:hidden'>
          <span aria-hidden='true' className='h-1 w-10 rounded-full bg-border' />
        </div>
        <DialogHeader className='flex shrink-0 flex-row items-start gap-3 border-b border-border-soft px-4 pt-3.5 pb-3.5 sm:gap-3.5 sm:px-6 sm:pt-6 sm:pb-4'>
          <span
            className={cn(
              'grid size-10 shrink-0 place-items-center rounded-xl sm:size-11',
              tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-accent text-primary',
            )}
          >
            <Icon className='size-5' name={icon} />
          </span>
          <div className='flex min-w-0 flex-1 flex-col gap-1'>
            <DialogTitle className='text-lg leading-[23px] font-extrabold text-foreground sm:text-xl'>
              {title}
            </DialogTitle>
            <DialogDescription className='text-[13px] leading-[18px] font-medium sm:leading-[1.45]'>
              {description}
            </DialogDescription>
          </div>
          <DialogClose
            disabled={isBusy}
            render={
              <Button
                aria-label={closeLabel}
                className='-mt-1.5 -mr-1.5 size-11 shrink-0 rounded-lg text-muted-foreground sm:mt-0 sm:mr-0 sm:size-8 sm:border-border sm:bg-card'
                type='button'
                variant='ghost'
              />
            }
          >
            <Icon className='size-[18px] sm:size-4' name='x' />
          </DialogClose>
        </DialogHeader>
        <div className='flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 py-4 sm:gap-4 sm:px-6 sm:py-5'>
          {children}
        </div>
        {alertMessage ? (
          <div className='shrink-0 px-4 pb-3 sm:px-6'>
            <BillingInlineAlert message={alertMessage} />
          </div>
        ) : null}
        <DialogFooter className='shrink-0 flex-col-reverse gap-2.5 border-t border-border-soft bg-card px-4 pt-3.5 pb-6 sm:flex-row sm:items-center sm:justify-end sm:gap-3 sm:px-6 sm:pt-4'>
          {footer}
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
