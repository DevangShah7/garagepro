import React from 'react'

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-charcoal">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string
  value: string | number
  hint?: string
  tone?: 'default' | 'positive' | 'warning' | 'danger'
}) {
  const valueTone = {
    default: 'text-charcoal',
    positive: 'text-emerald-600',
    warning: 'text-amber-600',
    danger: 'text-red-600',
  }[tone]
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold ${valueTone}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    </div>
  )
}

export function EmptyState({
  title,
  message,
  action,
  colSpan,
}: {
  title: string
  message: string
  action?: React.ReactNode
  colSpan?: number
}) {
  return (
    <tr>
      <td colSpan={colSpan ?? 8} className="px-4 py-12 text-center">
        <p className="text-sm font-medium text-gray-700">{title}</p>
        <p className="mt-1 text-sm text-gray-500">{message}</p>
        {action && <div className="mt-4 flex justify-center">{action}</div>}
      </td>
    </tr>
  )
}
