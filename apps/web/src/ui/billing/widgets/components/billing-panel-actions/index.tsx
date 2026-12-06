import type { RouteName } from '@/constants/routes'
import { buttonVariants } from '@/ui/shadcn/button'
import { cn } from '@/ui/shared/lib/utils'
import { Anchor } from '@/ui/shared/widgets/components/anchor'
import { Icon, type IconName } from '@/ui/shared/widgets/components/icon'

export type BillingPanelAction = {
  icon: IconName
  label: string
  route: RouteName
  variant: 'default' | 'outline'
}

export type BillingPanelActionsProps = {
  actions: readonly BillingPanelAction[]
}

export const BillingPanelActions = ({ actions }: BillingPanelActionsProps) => {
  if (actions.length === 0) return null

  return (
    <div className='flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:gap-2.5'>
      {actions.map(({ icon, label, route, variant }) => (
        <Anchor
          className={cn(
            buttonVariants({ variant }),
            'h-12 w-full gap-[7px] rounded-xl px-[18px] text-sm sm:h-10 sm:w-auto sm:rounded-[10px] sm:text-[13px]',
            variant === 'default'
              ? 'font-bold shadow-primary'
              : 'bg-card font-extrabold text-foreground',
          )}
          key={route}
          route={route}
        >
          <Icon className='size-[15px]' name={icon} />
          {label}
        </Anchor>
      ))}
    </div>
  )
}
