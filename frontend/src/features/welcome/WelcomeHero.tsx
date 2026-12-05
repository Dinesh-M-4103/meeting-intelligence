import type { ReactNode } from 'react'

type WelcomeHeroProps = {
  /** The action buttons shown under the pitch. */
  children: ReactNode
}

export function WelcomeHero({ children }: WelcomeHeroProps) {
  return (
    <section className="m-auto flex max-w-xl flex-col items-center gap-6 p-8 text-center">
      <div className="flex flex-col gap-3">
        <h1 className="text-xl font-semibold">Meeting Intelligence</h1>
        <p className="text-base text-zinc-600 dark:text-zinc-400">
          Turn meeting transcripts into decisions, action items and answers that cite the exact moment.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">{children}</div>
      <p className="text-sm text-zinc-500 dark:text-zinc-400">Upload a transcript to get started.</p>
    </section>
  )
}
