import { Dialog } from '@/components/ui/Dialog'
import { Spinner } from '@/components/ui/Spinner'
import { Dropzone } from '@/features/upload/Dropzone'
import { useUpload } from '@/features/upload/useUpload'

type UploadDialogProps = { open: boolean; onClose: () => void }

export function UploadDialog({ open, onClose }: UploadDialogProps) {
  const { status, error, upload, reset } = useUpload(handleClose)
  const uploading = status === 'uploading'

  function handleClose() {
    reset()
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={uploading ? () => undefined : handleClose}
      title="Upload a transcript"
      description="Lines should look like [00:01:23] Speaker: text."
    >
      {uploading ? (
        <div className="flex items-center justify-center gap-3 py-8">
          <Spinner label="Uploading" />
          <p className="text-sm">Processing transcript. This can take a moment.</p>
        </div>
      ) : (
        <>
          <Dropzone onSelect={(file) => void upload(file)} />
          {error && (
            <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
        </>
      )}
    </Dialog>
  )
}
