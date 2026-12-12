'use client'

import { useMemo, useState } from 'react'
import { Download, FileText, TrendingUp } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { currency, date, documentTotals, titleCase } from '@/lib/format'
import { useStore } from '@/lib/store'

type Preset = 'month' | '30days' | 'quarter' | 'year' | 'all'

const startOfMonth = () => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function presetRange(preset: Preset): { start: string; end: string } {
  const end = new Date()
  end.setHours(23, 59, 59, 999)
  let start: Date
  switch (preset) {
    case '30days':
      start = new Date()
      start.setDate(start.getDate() - 30)
      break
    case 'quarter':
      start = new Date(end.getFullYear(), Math.floor(end.getMonth() / 3) * 3, 1)
      break
    case 'year':
      start = new Date(end.getFullYear(), 0, 1)
      break
    case 'all':
      start = new Date(2000, 0, 1)
      break
    default:
      start = startOfMonth()
  }
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) }
}

const inRange = (value: string, start: string, end: string) => {
  const d = value.slice(0, 10)
  return d >= start && d <= end
}

export default function ReportsPage() {
  const { data } = useStore()
  const [preset, setPreset] = useState<Preset>('month')
  const [range, setRange] = useState(presetRange('month'))

  const applyPreset = (next: Preset) => {
    setPreset(next)
    setRange(presetRange(next))
  }

  const filtered = useMemo(() => {
    const invoices = data.invoices.filter((i) => i.status !== 'CANCELLED' && inRange(i.date, range.start, range.end))
    const payments = data.payments.filter((p) => inRange(p.date, range.start, range.end))
    const expenses = data.expenses.filter((e) => inRange(e.date, range.start, range.end))
    const purchases = data.purchases.filter(
      (p) => p.status === 'FINALIZED' && inRange(p.date, range.start, range.end)
    )
    return { invoices, payments, expenses, purchases }
  }, [data, range])

  const invoiced = filtered.invoices.reduce((s, i) => s + documentTotals(i.items, i.discountPercent).total, 0)
  const invoicedTaxable = filtered.invoices.reduce((s, i) => s + documentTotals(i.items, i.discountPercent).taxable, 0)
  const gstCollected = filtered.invoices.reduce((s, i) => s + documentTotals(i.items, i.discountPercent).tax, 0)
  const collected = filtered.payments.reduce((s, p) => s + p.amount, 0)
  const expenseTotal = filtered.expenses.reduce((s, e) => s + e.amount, 0)
  const purchaseTotal = filtered.purchases.reduce((s, p) => {
    const base = p.items.reduce((sum, item) => sum + item.quantity * item.purchasePrice, 0)
    const tax = p.items.reduce((sum, item) => sum + item.quantity * item.purchasePrice * (item.taxRate / 100), 0)
    return s + base + tax
  }, 0)
  const profit = invoicedTaxable - expenseTotal

  const months = useMemo(() => {
    const end = new Date(range.end)
    return Array.from({ length: 6 }).map((_, index) => {
      const d = new Date(end.getFullYear(), end.getMonth() - (5 - index), 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const revenue = data.payments.filter((p) => p.date.slice(0, 7) === key).reduce((s, p) => s + p.amount, 0)
      const expense = data.expenses.filter((e) => e.date.slice(0, 7) === key).reduce((s, e) => s + e.amount, 0)
      return { key, label: d.toLocaleDateString('en-IN', { month: 'short' }), revenue, expense }
    })
  }, [data, range.end])
  const chartMax = Math.max(...months.flatMap((m) => [m.revenue, m.expense]), 1)

  const topCustomers = useMemo(() => {
    const map = new Map<string, { name: string; invoiced: number; collected: number; invoices: number }>()
    filtered.invoices.forEach((invoice) => {
      const customer = data.customers.find((c) => c.id === invoice.customerId)
      const existing = map.get(invoice.customerId) ?? {
        name: customer?.name ?? 'Unknown',
        invoiced: 0,
        collected: 0,
        invoices: 0,
      }
      existing.invoiced += documentTotals(invoice.items, invoice.discountPercent).total
      existing.invoices += 1
      map.set(invoice.customerId, existing)
    })
    filtered.payments.forEach((payment) => {
      const existing = map.get(payment.customerId)
      if (existing) existing.collected += payment.amount
    })
    return [...map.values()].sort((a, b) => b.invoiced - a.invoiced).slice(0, 8)
  }, [filtered, data.customers])

  const productSales = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>()
    filtered.invoices.forEach((invoice) => {
      invoice.items
        .filter((item) => item.kind === 'product')
        .forEach((item) => {
          const existing = map.get(item.refId) ?? { name: item.name, qty: 0, revenue: 0 }
          existing.qty += item.quantity
          existing.revenue += item.quantity * item.unitPrice
          map.set(item.refId, existing)
        })
    })
    return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 8)
  }, [filtered.invoices])

  const exportCsv = () => {
    const rows: string[][] = [['Type', 'Date', 'Reference', 'Party', 'Status', 'Taxable', 'Tax', 'Total']]
    filtered.invoices.forEach((invoice) => {
      const totals = documentTotals(invoice.items, invoice.discountPercent)
      rows.push([
        'Invoice',
        invoice.date,
        invoice.number,
        data.customers.find((c) => c.id === invoice.customerId)?.name ?? '',
        invoice.status,
        totals.taxable.toFixed(2),
        totals.tax.toFixed(2),
        totals.total.toFixed(2),
      ])
    })
    filtered.payments.forEach((payment) => {
      rows.push([
        'Payment',
        payment.date,
        payment.reference || payment.id,
        data.customers.find((c) => c.id === payment.customerId)?.name ?? '',
        payment.method,
        '',
        '',
        payment.amount.toFixed(2),
      ])
    })
    filtered.expenses.forEach((expense) => {
      rows.push(['Expense', expense.date, expense.title, expense.category, expense.method, '', '', expense.amount.toFixed(2)])
    })
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `garagepro-report-${range.start}-to-${range.end}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const gstRows = filtered.invoices.map((invoice) => {
    const totals = documentTotals(invoice.items, invoice.discountPercent)
    const half = totals.tax / 2
    return {
      invoice,
      totals,
      cgst: data.profile.useIgst ? 0 : half,
      sgst: data.profile.useIgst ? 0 : half,
      igst: data.profile.useIgst ? totals.tax : 0,
    }
  })

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Revenue, expenses, GST and customer performance."
        actions={
          <>
            <Button variant="secondary" onClick={() => window.print()}>
              <FileText className="mr-2 h-4 w-4" /> Print
            </Button>
            <Button onClick={exportCsv}>
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
          </>
        }
      />

      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {([
            ['month', 'This month'],
            ['30days', 'Last 30 days'],
            ['quarter', 'This quarter'],
            ['year', 'This year'],
            ['all', 'All time'],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => applyPreset(value)}
              className={[
                'rounded-lg px-3 py-2 text-sm font-medium transition',
                preset === value
                  ? 'bg-primary text-white'
                  : 'border border-gray-300 bg-white text-gray-600 hover:bg-gray-50',
              ].join(' ')}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-500">From</span>
            <input
              type="date"
              value={range.start}
              onChange={(e) => {
                setPreset('all')
                setRange({ ...range, start: e.target.value })
              }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-500">To</span>
            <input
              type="date"
              value={range.end}
              onChange={(e) => {
                setPreset('all')
                setRange({ ...range, end: e.target.value })
              }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </label>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Invoiced" value={currency(invoiced)} hint={`${filtered.invoices.length} invoices`} />
        <StatCard label="Collected" value={currency(collected)} hint={`${filtered.payments.length} payments`} tone="positive" />
        <StatCard label="Expenses" value={currency(expenseTotal)} hint={`${filtered.expenses.length} entries`} tone="danger" />
        <StatCard
          label="Operating profit"
          value={currency(profit)}
          hint="Taxable revenue less expenses"
          tone={profit >= 0 ? 'positive' : 'danger'}
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <StatCard label="GST collected" value={currency(gstCollected)} hint={data.profile.useIgst ? 'IGST' : 'CGST + SGST'} />
        <StatCard label="Purchases" value={currency(purchaseTotal)} hint={`${filtered.purchases.length} finalised POs`} />
        <StatCard label="Outstanding" value={currency(Math.max(invoiced - collected, 0))} hint="Invoiced but not collected" tone="warning" />
      </div>

      <div className="mt-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-charcoal">Revenue vs expenses</h2>
            <p className="text-sm text-gray-500">Last 6 months · collections and operating costs</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Collections
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-red-400" /> Expenses
            </span>
          </div>
        </div>
        <div className="flex h-56 items-end gap-6">
          {months.map((month) => (
            <div key={month.key} className="flex flex-1 flex-col items-center gap-2">
              <div className="flex w-full flex-1 items-end justify-center gap-1">
                <div
                  className="w-1/3 rounded-t bg-primary/80"
                  style={{ height: `${Math.max((month.revenue / chartMax) * 100, 2)}%` }}
                  title={`Collected ${currency(month.revenue)}`}
                />
                <div
                  className="w-1/3 rounded-t bg-red-400"
                  style={{ height: `${Math.max((month.expense / chartMax) * 100, 2)}%` }}
                  title={`Expenses ${currency(month.expense)}`}
                />
              </div>
              <span className="text-xs text-gray-500">{month.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 px-5 py-4">
            <h2 className="text-base font-semibold text-charcoal">Top customers</h2>
          </div>
          <Table className="w-full text-sm">
            <TableHeader>
              <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
                <th className="px-5 py-2 font-medium">Customer</th>
                <th className="px-5 py-2 text-right font-medium">Invoices</th>
                <th className="px-5 py-2 text-right font-medium">Invoiced</th>
                <th className="px-5 py-2 text-right font-medium">Collected</th>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topCustomers.map((row) => (
                <TableRow key={row.name} className="border-t border-gray-100">
                  <TableCell className="px-5 py-2 font-medium text-charcoal">{row.name}</TableCell>
                  <TableCell className="px-5 py-2 text-right text-gray-600">{row.invoices}</TableCell>
                  <TableCell className="px-5 py-2 text-right text-gray-600">{currency(row.invoiced)}</TableCell>
                  <TableCell className="px-5 py-2 text-right font-medium text-emerald-600">{currency(row.collected)}</TableCell>
                </TableRow>
              ))}
              {topCustomers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="px-5 py-8 text-center text-gray-500">
                    No invoices in this period.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 px-5 py-4">
            <h2 className="text-base font-semibold text-charcoal">Top products sold</h2>
          </div>
          <Table className="w-full text-sm">
            <TableHeader>
              <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
                <th className="px-5 py-2 font-medium">Product</th>
                <th className="px-5 py-2 text-right font-medium">Qty</th>
                <th className="px-5 py-2 text-right font-medium">Revenue</th>
              </TableRow>
            </TableHeader>
            <TableBody>
              {productSales.map((row) => (
                <TableRow key={row.name} className="border-t border-gray-100">
                  <TableCell className="px-5 py-2 font-medium text-charcoal">{row.name}</TableCell>
                  <TableCell className="px-5 py-2 text-right text-gray-600">{row.qty}</TableCell>
                  <TableCell className="px-5 py-2 text-right font-medium text-charcoal">{currency(row.revenue)}</TableCell>
                </TableRow>
              ))}
              {productSales.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="px-5 py-8 text-center text-gray-500">
                    No product sales in this period.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-charcoal">GST summary</h2>
            <p className="text-sm text-gray-500">
              {data.profile.useIgst ? 'Inter-state supply (IGST)' : 'Intra-state supply (CGST + SGST)'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
            <TrendingUp className="h-4 w-4" /> {currency(gstCollected)}
          </span>
        </div>
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <th className="px-5 py-2 font-medium">Invoice</th>
              <th className="px-5 py-2 font-medium">Date</th>
              <th className="px-5 py-2 text-right font-medium">Taxable</th>
              <th className="px-5 py-2 text-right font-medium">CGST</th>
              <th className="px-5 py-2 text-right font-medium">SGST</th>
              <th className="px-5 py-2 text-right font-medium">IGST</th>
              <th className="px-5 py-2 text-right font-medium">Total</th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {gstRows.map((row) => (
              <TableRow key={row.invoice.id} className="border-t border-gray-100">
                <TableCell className="px-5 py-2 font-medium text-charcoal">{row.invoice.number}</TableCell>
                <TableCell className="px-5 py-2 text-gray-500">{date(row.invoice.date)}</TableCell>
                <TableCell className="px-5 py-2 text-right text-gray-600">{currency(row.totals.taxable)}</TableCell>
                <TableCell className="px-5 py-2 text-right text-gray-600">{currency(row.cgst)}</TableCell>
                <TableCell className="px-5 py-2 text-right text-gray-600">{currency(row.sgst)}</TableCell>
                <TableCell className="px-5 py-2 text-right text-gray-600">{currency(row.igst)}</TableCell>
                <TableCell className="px-5 py-2 text-right font-medium text-charcoal">{currency(row.totals.total)}</TableCell>
              </TableRow>
            ))}
            {gstRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="px-5 py-8 text-center text-gray-500">
                  No invoices in this period.
                </TableCell>
              </TableRow>
            )}
            {gstRows.length > 0 && (
              <TableRow className="border-t-2 border-gray-200 bg-gray-50 font-semibold text-charcoal">
                <TableCell className="px-5 py-2" colSpan={2}>
                  Total
                </TableCell>
                <TableCell className="px-5 py-2 text-right">{currency(gstRows.reduce((s, r) => s + r.totals.taxable, 0))}</TableCell>
                <TableCell className="px-5 py-2 text-right">{currency(gstRows.reduce((s, r) => s + r.cgst, 0))}</TableCell>
                <TableCell className="px-5 py-2 text-right">{currency(gstRows.reduce((s, r) => s + r.sgst, 0))}</TableCell>
                <TableCell className="px-5 py-2 text-right">{currency(gstRows.reduce((s, r) => s + r.igst, 0))}</TableCell>
                <TableCell className="px-5 py-2 text-right">{currency(gstRows.reduce((s, r) => s + r.totals.total, 0))}</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4 text-sm shadow-sm">
          <p className="text-xs uppercase tracking-wide text-gray-400">Average invoice</p>
          <p className="mt-1 text-lg font-bold text-charcoal">
            {currency(filtered.invoices.length ? invoiced / filtered.invoices.length : 0)}
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 text-sm shadow-sm">
          <p className="text-xs uppercase tracking-wide text-gray-400">Collection rate</p>
          <p className="mt-1 text-lg font-bold text-charcoal">
            {invoiced > 0 ? `${Math.round((collected / invoiced) * 100)}%` : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 text-sm shadow-sm">
          <p className="text-xs uppercase tracking-wide text-gray-400">Expense ratio</p>
          <p className="mt-1 text-lg font-bold text-charcoal">
            {invoicedTaxable > 0 ? `${Math.round((expenseTotal / invoicedTaxable) * 100)}%` : '—'}
          </p>
        </div>
      </div>

      <p className="mt-4 text-xs text-gray-400">
        Period: {date(range.start)} to {date(range.end)} · {titleCase('generated')} from local GaragePro data.
      </p>
    </div>
  )
}
