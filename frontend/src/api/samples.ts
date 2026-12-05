import incidentPostmortem from '../../../samples/incident-postmortem.txt?raw'
import mobileAppRoadmapReview from '../../../samples/mobile-app-roadmap-review.txt?raw'
import productLaunchSync from '../../../samples/product-launch-sync.txt?raw'
import sprintPlanning from '../../../samples/sprint-planning.txt?raw'

export type SampleTranscript = { fileName: string; text: string }

/** Demo transcripts shared with the backend (repo-level samples/ folder). */
export const SAMPLE_TRANSCRIPTS: SampleTranscript[] = [
  { fileName: 'sprint-planning.txt', text: sprintPlanning },
  { fileName: 'incident-postmortem.txt', text: incidentPostmortem },
  { fileName: 'product-launch-sync.txt', text: productLaunchSync },
  { fileName: 'mobile-app-roadmap-review.txt', text: mobileAppRoadmapReview },
]
