import * as React from 'react'

export type ButtonVariant = 'default' | 'primary' | 'secondary' | 'outline'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'sm' | 'lg' | 'xl'
}

const variantClasses: Record<ButtonVariant, string> = {
  default: 'bg-gray-100 text-gray-800 hover:bg-gray-200',
  primary: 'bg-primary text-white hover:bg-primary-dark',
  secondary: 'bg-gray-200 text-gray-800 hover:bg-gray-300',
  outline: 'border-2 border-primary text-primary hover:bg-primary/10',
}

const sizeClasses: Record<string, string> = {
  sm: 'px-3 py-1.5 text-sm',
  lg: 'px-6 py-3 text-base',
  xl: 'px-8 py-4 text-lg',
}

export function Button({ variant = 'primary', size, className = '', type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        'inline-flex items-center justify-center rounded-md font-medium transition-colors',
        'focus:outline-none focus:ring-2 focus:ring-primary/40',
        'disabled:pointer-events-none disabled:opacity-50',
        variantClasses[variant],
        size ? sizeClasses[size] : 'px-4 py-2 text-sm',
        className,
      ].join(' ')}
      {...rest}
    />
  )
}
