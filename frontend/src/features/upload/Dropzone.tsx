import { UploadCloud } from 'lucide-react'
import { useState, type ChangeEvent, type DragEvent } from 'react'
import { validateFile } from '@/features/upload/validateFile'
import { cn } from '@/lib/cn'

type DropzoneProps = {
  /** Called with a file that passed validation. */
  onSelect: (file: File) => void
  disabled?: boolean
}

export function Dropzone({ onSelect, disabled = false }: DropzoneProps) {
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function accept(file: File | undefined) {
    if (!file) return
    const problem = validateFile(file)
    setError(problem)
    if (!problem) onSelect(file)
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setDragging(false)
    if (!disabled) accept(event.dataTransfer.files[0])
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    accept(event.target.files?.[0])
    event.target.value = ''
  }

  return (
    <div className="flex flex-col gap-2">
      <label
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed p-8 text-center transition-colors duration-150 ease-out has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-indigo-600 dark:has-focus-visible:outline-indigo-400',
          dragging
            ? 'border-indigo-600 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-950'
            : 'border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900',
          disabled && 'cursor-not-allowed opacity-50',
        )}
      >
        <UploadCloud size={20} aria-hidden="true" className="text-zinc-400" />
        <span className="text-sm">
          Drag a transcript here or <span className="font-medium text-indigo-600 dark:text-indigo-400">choose a file</span>
        </span>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">.txt only, up to 2 MB</span>
        <input type="file" accept=".txt,text/plain" disabled={disabled} onChange={handleChange} className="sr-only" />
      </label>
      {error && (
        <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  )
}
