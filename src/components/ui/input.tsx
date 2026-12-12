import * as React from 'react'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Render a textarea with this many rows instead of a single-line input. */
  rows?: number
}

export function Input({ placeholder, type = 'text', rows, className = '', ...rest }: InputProps) {
  const inputClassName = [
    'w-full rounded-lg border border-gray-300 px-4 py-3 text-sm',
    'focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20',
    'disabled:pointer-events-none disabled:opacity-50',
    className,
  ].join(' ')

  if (rows) {
    return (
      <textarea
        className={inputClassName}
        rows={rows}
        placeholder={placeholder}
        {...(rest as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
      />
    )
  }

  return <input className={inputClassName} type={type} placeholder={placeholder} {...rest} />
}
