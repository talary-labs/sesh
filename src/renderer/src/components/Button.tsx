import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, Ref } from 'react'
import styles from './Button.module.css'

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title'> {
  icon?: LucideIcon
  /** Visible text. Without it the button shows only its icon, and the tooltip becomes its name. */
  label?: string
  /** What the button does, and its shortcut if it has one. */
  tooltip: string
  variant?: 'default' | 'primary' | 'danger'
  ref?: Ref<HTMLButtonElement>
}

export function Button({ icon: Icon, label, tooltip, variant = 'default', className, children, ...rest }: ButtonProps) {
  const classes = [styles.button, label ? '' : styles.iconOnly, variant === 'default' ? '' : styles[variant], className]
  return (
    <button
      type="button"
      title={tooltip}
      aria-label={label ? undefined : tooltip}
      className={classes.filter(Boolean).join(' ')}
      {...rest}
    >
      {Icon && <Icon size={16} aria-hidden />}
      {label}
      {children}
    </button>
  )
}
