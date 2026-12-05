import type { Insights } from '@/api/types'

export type SampleMeta = { title: string; insights: Insights }

/** Hand-written insights for the demo transcripts in samples/, keyed by file name. */
export const SAMPLE_META: Record<string, SampleMeta> = {
  'sprint-planning.txt': {
    title: 'Sprint 48 planning',
    insights: {
      summary:
        "Planning for Sprint 48 (December 2–15). The team plans 36 points instead of the usual 40, after delivering 34 last sprint and with Elena and Tom out for part of this one. SSO (PLAT-412) goes first, followed by the invoice CSV export (PLAT-431) and the dashboard speed-up (PLAT-440). A Postgres 16 upgrade was proposed but not approved, and the flaky checkout test has no owner.",
      decisions: [
        { text: 'Plan 36 points for Sprint 48.', timestamp: '00:01:47', speaker: 'Priya' },
        { text: 'Finish SSO (PLAT-412) before any other work starts.', timestamp: '00:02:52', speaker: 'Priya' },
        {
          text: 'Build the invoice CSV export as a background job with a signed link that expires after 24 hours, behind the billing_export flag, enabled for Northwind first.',
          timestamp: '00:06:35',
          speaker: 'Priya',
        },
        {
          text: 'Do the dashboard index and cached rollup (PLAT-440) now; the Postgres 16 upgrade stays unapproved.',
          timestamp: '00:12:05',
          speaker: 'Priya',
        },
      ],
      actionItems: [
        { task: 'Merge the SAML logout flow and audit log entries (PLAT-412).', owner: 'Marcus', due: '2026-12-04', timestamp: '00:02:10' },
        { task: 'Build the CSV export job, endpoint and email (PLAT-431).', owner: 'Elena', due: '2026-12-09', timestamp: '00:06:58' },
        { task: 'Write a test plan that includes the 120,000-row Northwind case.', owner: 'Tom', due: '2026-12-08', timestamp: '00:07:20' },
        { task: 'Write up Postgres 16 upgrade risks and a rollback plan.', owner: 'Marcus', due: '2026-12-04', timestamp: '00:11:44' },
        { task: 'Fix the flaky checkout test (about 2 points).', owner: null, due: null, timestamp: '00:15:49' },
        { task: 'Post the Sprint 48 goals in the eng-planning channel.', owner: 'Priya', due: '2026-12-02', timestamp: '00:16:20' },
        { task: 'Tell the Northwind account manager they get the export first.', owner: 'Priya', due: null, timestamp: '00:16:50' },
      ],
      risks: [
        { text: 'Postgres 16 upgrade needs a maintenance window and would land while Elena and Tom are out; it was proposed, not approved.', timestamp: '00:11:03', speaker: 'Elena' },
        { text: 'The flaky checkout test failed 6 of 40 runs last week and has no owner.', timestamp: '00:15:12', speaker: 'Tom' },
        { text: 'Northwind will hit the 120,000-row export case right away.', timestamp: '00:16:41', speaker: 'Elena' },
      ],
      topics: ['Sprint capacity', 'SSO (PLAT-412)', 'Invoice CSV export (PLAT-431)', 'Dashboard speed (PLAT-440)', 'Postgres 16 upgrade', 'Flaky tests'],
    },
  },
  'incident-postmortem.txt': {
    title: 'INC-2291 checkout outage postmortem',
    insights: {
      summary:
        'Postmortem for INC-2291, a 95-minute checkout outage on Tuesday, December 1st (14:12–15:47 UTC) that failed about 1,840 checkouts, an estimated $61,000 in lost revenue. Release 2026.12.1 renamed a config variable, so the service silently fell back to a 20-connection pool, and the alert threshold (50% for 10 minutes) was too loose to fire. The team agreed on a tighter alert, a CI config check, required canary deploys for checkout and customer credits. A Friday deploy freeze was proposed but not decided.',
      decisions: [
        { text: 'Page when the checkout 5xx rate is above 5% for 3 minutes.', timestamp: '00:06:42', speaker: 'Aisha' },
        { text: 'Add a CI check for missing or large changes to required production settings (OPS-873).', timestamp: '00:08:04', speaker: 'Aisha' },
        { text: 'Require canary deploys (10% of traffic for 15 minutes) for the checkout service (OPS-880).', timestamp: '00:11:25', speaker: 'Aisha' },
        { text: 'Give each of the 212 customers who contacted support a $25 credit.', timestamp: '00:12:18', speaker: 'Aisha' },
      ],
      actionItems: [
        { task: 'Change the checkout alert to 5% for 3 minutes and add a pool saturation panel.', owner: 'Jamal', due: '2026-12-07', timestamp: '00:06:42' },
        { task: 'Implement the CI config validation (OPS-873).', owner: 'Sofia', due: '2026-12-11', timestamp: '00:08:04' },
        { task: 'Pull the incident count by weekday for the last six months.', owner: 'Dev', due: '2026-12-17', timestamp: '00:09:45' },
        { task: 'Estimate the canary deploy work (OPS-880) at the ops sync.', owner: 'Jamal', due: '2026-12-10', timestamp: '00:11:25' },
        { task: 'Send the apology and $25 credit email to the 212 customers.', owner: 'Ben', due: '2026-12-04', timestamp: '00:13:05' },
        { task: 'Publish the final postmortem document.', owner: 'Aisha', due: '2026-12-04', timestamp: '00:13:48' },
        { task: 'Add the rollback steps to the runbook.', owner: null, due: null, timestamp: '00:13:30' },
      ],
      risks: [
        { text: 'A Friday deploy freeze was proposed but not decided; a Friday freeze would not have prevented this Tuesday incident.', timestamp: '00:09:02', speaker: 'Jamal' },
        { text: 'There is no dashboard for pool saturation, and the rollback steps are not written down.', timestamp: '00:05:30', speaker: 'Sofia' },
        { text: 'The $61,000 revenue loss is an upper bound because some customers retried successfully.', timestamp: '00:04:05', speaker: 'Ben' },
      ],
      topics: ['INC-2291', 'Connection pool misconfiguration', 'Alert thresholds', 'Config validation', 'Canary deploys', 'Friday deploy freeze', 'Customer credits'],
    },
  },
  'product-launch-sync.txt': {
    title: 'Pulse 2.0 launch sync',
    insights: {
      summary:
        'Launch sync for Pulse 2.0. The team set code freeze for Tuesday, January 5th and launch for Tuesday, January 12th, 2027, with a webinar on January 14th. CSV export timeouts (PULSE-318) are a launch blocker; the Safari slowdown (PULSE-341) is not. A new $39 Team Plus tier was proposed but not decided; Carlos will bring a proposal on December 11th. Help center articles still have no owner.',
      decisions: [
        { text: 'Code freeze on Tuesday, January 5th; launch on Tuesday, January 12th, 2027.', timestamp: '00:03:10', speaker: 'Nadia' },
        { text: 'Treat the CSV export timeouts above 20,000 rows (PULSE-318) as a launch blocker.', timestamp: '00:01:52', speaker: 'Nadia' },
        { text: 'Hold the launch webinar on Thursday, January 14th at 11 a.m. Pacific.', timestamp: '00:04:40', speaker: 'Nadia' },
        { text: 'Ship with a warning for the Safari slowdown above 30 widgets (PULSE-341) and fix it after launch.', timestamp: '00:11:10', speaker: 'Nadia' },
      ],
      actionItems: [
        { task: 'Fix the CSV export timeouts (PULSE-318).', owner: 'Oliver', due: '2027-01-05', timestamp: '00:02:03' },
        { task: 'Deliver the launch page and three in-app tour screens.', owner: 'Hannah', due: '2026-12-18', timestamp: '00:03:40' },
        { task: 'Open webinar registration.', owner: 'Carlos', due: '2026-12-21', timestamp: '00:04:58' },
        { task: 'Get a customer quote from Fabrikam for the press briefings.', owner: 'Rui', due: '2026-12-11', timestamp: '00:06:05' },
        { task: 'Bring a Team Plus pricing proposal with revenue impact.', owner: 'Carlos', due: '2026-12-11', timestamp: '00:07:48' },
        { task: 'Write the technical section of the dashboard migration guide.', owner: 'Oliver', due: '2026-12-23', timestamp: '00:09:25' },
        { task: 'Draft the dashboard migration guide.', owner: 'Nadia', due: '2027-01-08', timestamp: '00:09:05' },
        { task: 'Send the launch checklist to the team.', owner: 'Nadia', due: '2026-12-04', timestamp: '00:11:55' },
        { task: 'Write the help center articles for the new dashboard builder.', owner: null, due: null, timestamp: '00:08:40' },
      ],
      risks: [
        { text: 'Sales has no material for a Team Plus tier and would need at least three weeks of training.', timestamp: '00:07:00', speaker: 'Rui' },
        { text: 'Help center articles are not written and support is not on the call.', timestamp: '00:08:40', speaker: 'Oliver' },
        { text: '2,300 accounts with custom dashboards need a migration guide.', timestamp: '00:08:40', speaker: 'Oliver' },
        { text: 'The dashboard builder takes about 3 seconds to render in Safari with more than 30 widgets (PULSE-341).', timestamp: '00:10:20', speaker: 'Hannah' },
      ],
      topics: ['Launch date', 'Code freeze', 'PULSE-318 export blocker', 'Webinar and press', 'Team Plus pricing', 'Migration guide', 'Safari performance'],
    },
  },
  'mobile-app-roadmap-review.txt': {
    title: 'Mobile App Roadmap Review',
    insights: {
      summary:
        'The team reviewed the Q1 mobile roadmap. Android crash MOB-517 comes before any new feature work, read-only offline mode (Option B) is selected, release 4.9 is planned for December 16th and release 5.0 for the end of January. Open risks: no owner for the push notification service and only two older Samsung devices for QA.',
      decisions: [
        { text: 'MOB-517 is the top priority, and no new feature work starts on Android until the crash rate is back under 1 percent.', timestamp: '00:01:30', speaker: 'Kavya' },
        { text: 'Option B, read-only offline, is selected for Q1.', timestamp: '00:03:30', speaker: 'Kavya' },
        { text: 'The team uses a cloud device farm for the Samsung testing.', timestamp: '00:08:30', speaker: 'Kavya' },
      ],
      actionItems: [
        { task: 'Have a fix for MOB-517 in review.', owner: 'Arjun', due: '2026-12-09', timestamp: '00:01:52' },
        { task: 'Write the technical design for read-only offline.', owner: 'Sanjay', due: '2026-12-11', timestamp: '00:03:47' },
        { task: 'Check with support how many calls are about order status today.', owner: 'Meera', due: 'next Monday', timestamp: '00:04:31' },
        { task: 'Add the rating and crash rate to the weekly dashboard.', owner: 'Meera', due: 'starting this Friday', timestamp: '00:07:34' },
        { task: 'Set up the cloud device farm.', owner: 'Arjun', due: '2026-12-10', timestamp: '00:08:30' },
      ],
      risks: [
        { text: 'If cached data is stale, users might see an old order status and call support.', timestamp: '00:04:05', speaker: 'Meera' },
        { text: 'Moving the iOS app to the new SwiftUI navigation feels risky in the same quarter as offline mode and is not approved for Q1.', timestamp: '00:05:40', speaker: 'Meera' },
        { text: 'Apple is changing the push token format in February and the notification service still uses the old library.', timestamp: '00:06:10', speaker: 'Sanjay' },
        { text: 'No owner for the notification service since Rohit left.', timestamp: '00:06:33', speaker: 'Sanjay' },
        { text: 'Only two older Samsung devices are available in the device lab for QA testing release 4.9.', timestamp: '00:08:08', speaker: 'Arjun' },
      ],
      topics: ['Q1 mobile roadmap', 'Android crash rate', 'Offline mode', 'Push notifications', 'App store rating'],
    },
  },
}
