import type { BlockedModule } from '@/constants/routes'
import { BillingErrorState } from '@/ui/billing/widgets/components/billing-error-state'
import { BillingLoadingState } from '@/ui/billing/widgets/components/billing-loading-state'
import { BillingPageHeader } from '@/ui/billing/widgets/components/billing-page-header'
import { BillingPanelActions } from '@/ui/billing/widgets/components/billing-panel-actions'
import { BillingStatusPanel } from '@/ui/billing/widgets/components/billing-status-panel'

import { useBlockedModulePage } from './use-blocked-module-page'

export type BlockedModulePageProps = {
  module: BlockedModule
  returnTo?: string
}

export const BlockedModulePage = ({ module, returnTo }: BlockedModulePageProps) => {
  const { view, title, subtitle, panel, panelRef, handleRetry } = useBlockedModulePage({
    module,
    returnTo,
  })

  return (
    <div className='flex flex-1 flex-col gap-3.5 sm:gap-[18px]'>
      <BillingPageHeader subtitle={subtitle} title={title} />

      {view === 'loading' && <BillingLoadingState label='Verificando o acesso...' />}
      {view === 'error' && (
        <BillingErrorState
          message='Não foi possível verificar o acesso da loja. Tente novamente.'
          onRetry={handleRetry}
        />
      )}
      {panel && (
        <BillingStatusPanel
          contentRef={panelRef}
          description={panel.description}
          icon={panel.icon}
          role={panel.role}
          title={panel.title}
          tone={panel.tone}
        >
          <BillingPanelActions actions={panel.actions} />
          {panel.footnote && (
            <p className='text-xs font-semibold leading-[1.45] text-muted-foreground'>
              {panel.footnote}
            </p>
          )}
        </BillingStatusPanel>
      )}
    </div>
  )
}
