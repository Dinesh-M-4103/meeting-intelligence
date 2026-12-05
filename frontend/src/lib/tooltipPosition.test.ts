import { tooltipPosition, type Box } from '@/lib/tooltipPosition'

const viewport = { width: 1000, height: 800 }
const tooltip = { width: 288, height: 100 }
const chip = (left: number, top: number): Box => ({ left, top, right: left + 80, bottom: top + 24 })

describe('tooltipPosition', () => {
  it('goes above the anchor, aligned to its left edge', () => {
    expect(tooltipPosition(chip(200, 400), tooltip, viewport)).toEqual({ side: 'above', left: 200, top: 294 })
  })

  it('flips below when there is no room above', () => {
    expect(tooltipPosition(chip(200, 50), tooltip, viewport)).toEqual({ side: 'below', left: 200, top: 80 })
  })

  it('stays above when it just fits and below when it just does not', () => {
    // needs 100 + 6 + 8 margin = 114 above the anchor
    expect(tooltipPosition(chip(200, 114), tooltip, viewport).side).toBe('above')
    expect(tooltipPosition(chip(200, 113), tooltip, viewport).side).toBe('below')
  })

  it('shifts left to stay 8px inside the right edge', () => {
    expect(tooltipPosition(chip(900, 400), tooltip, viewport).left).toBe(1000 - 288 - 8)
  })

  it('shifts right to stay 8px inside the left edge', () => {
    expect(tooltipPosition(chip(-30, 400), tooltip, viewport).left).toBe(8)
  })

  it('uses the side with more room and clamps when neither side fits', () => {
    const tall = { width: 288, height: 700 }
    const above = tooltipPosition(chip(200, 500), tall, viewport)
    expect(above.side).toBe('above')
    expect(above.top).toBe(8)
    const below = tooltipPosition(chip(200, 100), tall, viewport)
    expect(below.side).toBe('below')
    expect(below.top).toBe(800 - 700 - 8)
  })

  it('pins a tooltip wider than the viewport to the left margin', () => {
    expect(tooltipPosition(chip(50, 400), { width: 500, height: 50 }, { width: 300, height: 800 }).left).toBe(8)
  })
})
