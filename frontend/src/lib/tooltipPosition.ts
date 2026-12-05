export type Box = { left: number; top: number; right: number; bottom: number }
export type Size = { width: number; height: number }
export type TooltipPlacement = { left: number; top: number; side: 'above' | 'below' }

const GAP = 6
const MARGIN = 8

/**
 * Viewport coordinates (for `position: fixed`) of a tooltip next to its anchor.
 * It goes above the anchor, flips below when there is no room above, and is shifted
 * sideways so it stays at least `margin` px inside the viewport. When neither side has room,
 * it uses the side with more space and is clamped into the viewport.
 */
export function tooltipPosition(
  anchor: Box,
  tooltip: Size,
  viewport: Size,
  gap = GAP,
  margin = MARGIN,
): TooltipPlacement {
  const needed = tooltip.height + gap
  const roomAbove = anchor.top - margin
  const roomBelow = viewport.height - anchor.bottom - margin
  const side = roomAbove >= needed || (roomBelow < needed && roomAbove >= roomBelow) ? 'above' : 'below'

  const wantedTop = side === 'above' ? anchor.top - gap - tooltip.height : anchor.bottom + gap
  const maxTop = Math.max(margin, viewport.height - tooltip.height - margin)
  const maxLeft = Math.max(margin, viewport.width - tooltip.width - margin)
  return {
    side,
    top: Math.min(Math.max(wantedTop, margin), maxTop),
    left: Math.min(Math.max(anchor.left, margin), maxLeft),
  }
}
