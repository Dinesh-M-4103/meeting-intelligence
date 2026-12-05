import { render, screen } from '@testing-library/react'
import type { ChatResponse } from '@/api'
import { TracePanel } from '@/features/chat/TracePanel'

const response: ChatResponse = {
  answer: 'Marcus writes it up [S1].',
  citations: [],
  grounded: true,
  notFound: false,
  standaloneQuestion: 'Who writes up the upgrade?',
  trace: {
    route: 'insights',
    routeReason: 'keyword: action items',
    retrievalMs: 12,
    llmMs: 800,
    totalMs: 830,
    chunksConsidered: 5,
    topSimilarity: 0.4611,
    promptVersion: '4',
    promptTokens: 100,
    outputTokens: 20,
  },
}

describe('TracePanel', () => {
  it('shows the route, why it was chosen and the top similarity with 2 decimals', () => {
    render(<TracePanel response={response} />)

    expect(screen.getByText('insights')).toBeTruthy()
    expect(screen.getByText(/keyword: action items/)).toBeTruthy()
    expect(screen.getByText('0.46')).toBeTruthy()
  })

  it('shows a dash when there was no similarity search', () => {
    render(<TracePanel response={{ ...response, trace: { ...response.trace, topSimilarity: null } }} />)

    expect(screen.getByText('–')).toBeTruthy()
  })
})
