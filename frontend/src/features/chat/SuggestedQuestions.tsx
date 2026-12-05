import { Button } from '@/components/ui/Button'

type SuggestedQuestionsProps = { onPick: (question: string) => void }

const QUESTIONS = ['What was decided?', 'List all action items', 'What risks were raised?', 'Summarize the meeting']

export function SuggestedQuestions({ onPick }: SuggestedQuestionsProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-4">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">Ask a question, or start with one of these.</p>
      <div className="flex flex-wrap justify-center gap-2">
        {QUESTIONS.map((question) => (
          <Button key={question} variant="secondary" size="sm" onClick={() => onPick(question)}>
            {question}
          </Button>
        ))}
      </div>
    </div>
  )
}
