export const currency = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0)

export const number = (value: number, digits = 2) =>
  new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(Number.isFinite(value) ? value : 0)

export const date = (value?: string) => {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export const dateTime = (value?: string) => {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const today = () => new Date().toISOString().slice(0, 10)

export const addDays = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export const createId = (prefix = '') =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('')

export const titleCase = (value: string) =>
  value
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

export interface LineTotals {
  gross: number
  discount: number
  taxable: number
  tax: number
  total: number
}

export function lineTotal(item: { quantity: number; unitPrice: number; taxRate: number; discountPercent: number }) {
  const gross = item.quantity * item.unitPrice
  const discount = (gross * item.discountPercent) / 100
  const taxable = gross - discount
  const tax = (taxable * item.taxRate) / 100
  return { gross, discount, taxable, tax, total: taxable + tax }
}

export function documentTotals(items: { quantity: number; unitPrice: number; taxRate: number; discountPercent: number }[], discountPercent = 0): LineTotals {
  const base = items.reduce(
    (acc, item) => {
      const t = lineTotal(item)
      acc.gross += t.gross
      acc.discount += t.discount
      acc.taxable += t.taxable
      acc.tax += t.tax
      return acc
    },
    { gross: 0, discount: 0, taxable: 0, tax: 0 }
  )
  const extraDiscount = (base.taxable * discountPercent) / 100
  const taxable = base.taxable - extraDiscount
  const taxFraction = base.taxable > 0 ? base.tax / base.taxable : 0
  const tax = taxable * taxFraction
  return {
    gross: base.gross,
    discount: base.discount + extraDiscount,
    taxable,
    tax,
    total: taxable + tax,
  }
}

export const stockLabel = (product: { availableStock: number; minimumStock: number; unit: string }) =>
  `${number(product.availableStock)} ${product.unit}`

export const isLowStock = (product: { availableStock: number; minimumStock: number }) =>
  product.availableStock <= product.minimumStock
