import type { ComponentProps } from 'react'

type TabPanelProps = ComponentProps<'div'> & {
  /** Same prefix passed to Tabs. */
  idPrefix: string
  /** Id of the tab this panel belongs to. */
  tabId: string
}

/** Render only the panel of the selected tab. */
export function TabPanel({ idPrefix, tabId, ...props }: TabPanelProps) {
  return <div role="tabpanel" id={`${idPrefix}-panel-${tabId}`} aria-labelledby={`${idPrefix}-tab-${tabId}`} {...props} />
}
