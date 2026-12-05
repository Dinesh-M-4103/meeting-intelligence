import type { ReactNode } from 'react'
import { TabPanel } from '@/components/ui/TabPanel'
import { Tabs, type TabItem } from '@/components/ui/Tabs'

type RightPanelProps = {
  /** Optional tab bar; the children are shown as the panel of the selected tab. */
  tabs?: { items: TabItem[]; value: string; onChange: (id: string) => void }
  children: ReactNode
}

const ID_PREFIX = 'right-panel'

export function RightPanel({ tabs, children }: RightPanelProps) {
  return (
    <aside
      aria-label="Details"
      className="flex min-h-0 shrink-0 flex-col border-t border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 lg:w-100 lg:border-t-0 lg:border-l"
    >
      {tabs && (
        <Tabs
          tabs={tabs.items}
          value={tabs.value}
          onChange={tabs.onChange}
          label="Meeting details"
          idPrefix={ID_PREFIX}
          className="shrink-0 px-4 pt-2"
        />
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tabs ? (
          <TabPanel idPrefix={ID_PREFIX} tabId={tabs.value}>
            {children}
          </TabPanel>
        ) : (
          children
        )}
      </div>
    </aside>
  )
}
