import { Upload } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { UploadDialog } from '@/features/upload/UploadDialog'

type UploadButtonProps = { variant?: 'primary' | 'secondary'; size?: 'sm' | 'md' }

/** A button that opens the upload dialog. */
export function UploadButton({ variant = 'primary', size = 'md' }: UploadButtonProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>
        <Upload size={16} aria-hidden="true" />
        Upload
      </Button>
      <UploadDialog open={open} onClose={() => setOpen(false)} />
    </>
  )
}
