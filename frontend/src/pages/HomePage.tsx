import { AppShell } from '@/components/layout/AppShell'
import { MeetingGrid } from '@/features/meetings/MeetingGrid'
import { MeetingsGate } from '@/features/meetings/MeetingsGate'
import { useMeetings } from '@/features/meetings/useMeetings'
import { UploadButton } from '@/features/upload/UploadButton'
import { AskAllButton } from '@/features/welcome/AskAllButton'
import { HomeHeader } from '@/features/welcome/HomeHeader'
import { SampleMeetingsButton } from '@/features/welcome/SampleMeetingsButton'
import { WelcomeHero } from '@/features/welcome/WelcomeHero'

/** "/" – always reachable: the welcome screen when there are no meetings, otherwise the meeting cards. */
export function HomePage() {
  const { meetings } = useMeetings()

  return (
    <AppShell>
      <MeetingsGate>
        {meetings.length === 0 ? (
          <WelcomeHero>
            <UploadButton />
            <SampleMeetingsButton />
            <AskAllButton disabled />
          </WelcomeHero>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
              <HomeHeader>
                <UploadButton variant="secondary" />
                <AskAllButton disabled={false} />
              </HomeHeader>
              <MeetingGrid meetings={meetings} />
            </div>
          </div>
        )}
      </MeetingsGate>
    </AppShell>
  )
}
