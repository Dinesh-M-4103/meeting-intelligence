import { SAMPLE_META } from '@/api/mock/sampleInsights'
import { SAMPLE_TRANSCRIPTS } from '@/api/samples'

describe('sample transcripts', () => {
  it('bundles the four sample meetings', () => {
    expect(SAMPLE_TRANSCRIPTS.map((s) => s.fileName)).toEqual([
      'sprint-planning.txt',
      'incident-postmortem.txt',
      'product-launch-sync.txt',
      'mobile-app-roadmap-review.txt',
    ])
  })

  it('has curated mock insights for every sample and no transcript is empty', () => {
    for (const sample of SAMPLE_TRANSCRIPTS) {
      expect(sample.text.trim().length).toBeGreaterThan(0)
      expect(SAMPLE_META[sample.fileName]?.insights.decisions.length).toBeGreaterThan(0)
    }
  })
})
