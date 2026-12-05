import type { ComponentProps } from 'react'
import { Spinner } from '@/components/ui/Spinner'
import { buttonStyles, type ButtonSize, type ButtonVariant } from '@/components/ui/buttonStyles'

type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  type = 'button',
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonStyles(variant, size, className)}
      {...props}
    >
      {loading && <Spinner size={14} decorative className="text-current" />}
      {children}
    </button>
  )
}
