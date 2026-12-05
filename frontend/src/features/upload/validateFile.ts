export const MAX_FILE_BYTES = 2 * 1024 * 1024

/** Returns a message saying what is wrong and what to do, or null when the file can be uploaded. */
export function validateFile(file: File): string | null {
  if (!/\.txt$/i.test(file.name)) return 'Only .txt transcripts are supported. Choose a .txt file.'
  if (file.size === 0) return 'This file is empty. Choose a transcript with text in it.'
  if (file.size > MAX_FILE_BYTES) return 'This file is larger than 2 MB. Choose a smaller transcript.'
  return null
}
