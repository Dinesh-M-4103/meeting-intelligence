import { insightCounts } from '@/api/mock/insightCounts'
import { listMeetings, uploadMeeting } from '@/api/mock/meetings'
import { SAMPLE_TRANSCRIPTS } from '@/api/samples'

vi.mock('@/api/mock/delay', () => ({ delay: () => Promise.resolve() }))

describe('mock meeting counts', () => {
  beforeEach(() => localStorage.clear())

  it('counts the three insight lists', () => {
    const counts = insightCounts({
      summary: '',
      decisions: [{ text: 'a', timestamp: null, speaker: null }],
      actionItems: [],
      risks: [
        { text: 'b', speaker: null, timestamp: null },
        { text: 'c', speaker: null, timestamp: null },
      ],
      topics: [],
    })

    expect(counts).toEqual({ decisionCount: 1, actionItemCount: 0, riskCount: 2 })
  })

  it('puts the counts of the insights on the listed meetings, like the backend list does', async () => {
    const sample = SAMPLE_TRANSCRIPTS[0]
    const detail = await uploadMeeting(new File([sample.text], sample.fileName, { type: 'text/plain' }))

    const [listed] = await listMeetings()

    expect(listed.decisionCount).toBe(detail.insights.decisions.length)
    expect(listed.actionItemCount).toBe(detail.insights.actionItems.length)
    expect(listed.riskCount).toBe(detail.insights.risks.length)
    expect(listed.decisionCount).toBeGreaterThan(0)
  })
})
