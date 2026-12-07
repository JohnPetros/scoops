import { BillingPanelActions } from '@/ui/billing/widgets/components/billing-panel-actions'
import { BillingStatusPanel } from '@/ui/billing/widgets/components/billing-status-panel'

export const PreparingView = () => {
  return (
    <BillingStatusPanel
      description='Isso leva só alguns instantes. Esta página se atualiza sozinha quando os 14 dias do Scoops Completo estiverem liberados. Nada é cobrado.'
      icon='loader'
      role='status'
      title='Estamos preparando seu período de teste'
      tone='info'
    >
      <BillingPanelActions
        actions={[
          {
            icon: 'user-round',
            label: 'Minha conta',
            route: 'account',
            variant: 'outline',
          },
        ]}
      />
    </BillingStatusPanel>
  )
}
