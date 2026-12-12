'use client'

import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  IndianRupee,
  Package,
  Receipt,
  TrendingUp,
  Users,
} from 'lucide-react'
import { PageHeader, StatCard } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { documentTotals, currency, date, isLowStock, titleCase } from '@/lib/format'
import { invoicePaid, useStore } from '@/lib/store'
import { invoiceStatusTone, jobStatusTone } from '@/lib/status'

function monthKey(d: string | Date) {
  const date = typeof d === 'string' ? new Date(d) : d
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export default function DashboardPage() {
  const { data, session } = useStore()
  const { invoices, payments, jobCards, customers, vehicles, products } = data

  const now = new Date()
  const thisMonth = monthKey(now)

  const collectedThisMonth = payments
    .filter((p) => monthKey(p.date) === thisMonth)
    .reduce((sum, p) => sum + p.amount, 0)

  const revenueByMonth = Array.from({ length: 6 }).map((_, index) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1)
    const key = monthKey(d)
    const total = payments.filter((p) => monthKey(p.date) === key).reduce((sum, p) => sum + p.amount, 0)
    return { key, label: d.toLocaleDateString('en-IN', { month: 'short' }), total }
  })
  const chartMax = Math.max(...revenueByMonth.map((m) => m.total), 1)

  const openInvoices = invoices.filter((i) => i.status !== 'CANCELLED' && i.status !== 'PAID')
  const outstanding = openInvoices.reduce((sum, inv) => {
    const total = documentTotals(inv.items, inv.discountPercent).total
    return sum + Math.max(total - invoicePaid(inv.id, data), 0)
  }, 0)

  const activeJobs = jobCards.filter(
    (j) => !['DELIVERED', 'CANCELLED', 'READY_FOR_DELIVERY'].includes(j.status)
  )
  const lowStock = products.filter((p) => p.isActive && isLowStock(p))

  const recentJobs = [...jobCards]
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .slice(0, 5)

  const upcoming = openInvoices
    .map((inv) => ({
      invoice: inv,
      total: documentTotals(inv.items, inv.discountPercent).total,
      paid: invoicePaid(inv.id, data),
    }))
    .sort((a, b) => +new Date(a.invoice.date) - +new Date(b.invoice.date))
    .slice(0, 5)

  const productSales = new Map<string, { name: string; qty: number; revenue: number }>()
  invoices.forEach((inv) => {
    if (inv.status === 'CANCELLED') return
    inv.items
      .filter((item) => item.kind === 'product')
      .forEach((item) => {
        const existing = productSales.get(item.refId) ?? { name: item.name, qty: 0, revenue: 0 }
        existing.qty += item.quantity
        existing.revenue += item.quantity * item.unitPrice
        productSales.set(item.refId, existing)
      })
  })
  const topProducts = [...productSales.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 4)

  const customerName = (id: string) => customers.find((c) => c.id === id)?.name ?? '—'
  const vehicleName = (id: string) =>
    vehicles.find((v) => v.id === id)?.registrationNumber ?? '—'

  return (
    <div>
      <PageHeader
        title={`Good day, ${(session?.name ?? 'there').split(' ')[0]}`}
        subtitle={`${date(new Date().toISOString())} · Here is what is happening in the workshop today.`}
        actions={
          <>
            <Link
              href="/job-cards"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
            >
              <ClipboardList className="h-4 w-4" /> New job card
            </Link>
            <Link
              href="/invoices"
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <Receipt className="h-4 w-4" /> Create invoice
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Collected this month"
          value={currency(collectedThisMonth)}
          hint={`${payments.filter((p) => monthKey(p.date) === thisMonth).length} payments received`}
          tone="positive"
        />
        <StatCard
          label="Outstanding receivables"
          value={currency(outstanding)}
          hint={`${openInvoices.length} open invoices`}
          tone={outstanding > 0 ? 'warning' : 'positive'}
        />
        <StatCard
          label="Active job cards"
          value={activeJobs.length}
          hint={`${jobCards.length} total job cards`}
        />
        <StatCard
          label="Low stock alerts"
          value={lowStock.length}
          hint="Items at or below reorder level"
          tone={lowStock.length > 0 ? 'danger' : 'positive'}
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Customers" value={customers.length} hint="Total registered" />
        <StatCard label="Vehicles" value={vehicles.length} hint="Cars, bikes & scooters" />
        <StatCard label="Inventory value" value={currency(products.reduce((s, p) => s + p.availableStock * p.purchasePrice, 0))} hint="At purchase cost" />
        <StatCard label="Catalogue items" value={products.length} hint={`${products.filter((p) => p.isActive).length} active products`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-charcoal">Collections trend</h2>
              <p className="text-sm text-gray-500">Payments received over the last 6 months</p>
            </div>
            <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-600">
              <TrendingUp className="h-4 w-4" /> {currency(collectedThisMonth)} this month
            </span>
          </div>
          <div className="flex h-48 items-end gap-3">
            {revenueByMonth.map((month) => (
              <div key={month.key} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-[11px] font-medium text-gray-500">
                  {month.total > 0 ? `₹${Math.round(month.total / 1000)}k` : '—'}
                </span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-md bg-primary/80 transition-all hover:bg-primary"
                    style={{ height: `${Math.max((month.total / chartMax) * 100, 2)}%` }}
                    title={currency(month.total)}
                  />
                </div>
                <span className="text-xs text-gray-500">{month.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <h2 className="text-base font-semibold text-charcoal">Low stock</h2>
          </div>
          {lowStock.length === 0 ? (
            <p className="text-sm text-gray-500">All products are above reorder level.</p>
          ) : (
            <ul className="space-y-3">
              {lowStock.slice(0, 5).map((product) => (
                <li key={product.id} className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-charcoal">{product.name}</p>
                    <p className="text-xs text-gray-500">{product.sku}</p>
                  </div>
                  <Badge tone="red">
                    {product.availableStock} {product.unit}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/inventory"
            className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Manage inventory <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
            <h2 className="text-base font-semibold text-charcoal">Recent job cards</h2>
            <Link href="/job-cards" className="text-sm font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="text-left text-xs uppercase tracking-wider text-gray-400">
                <th className="px-6 py-3 font-medium">Job</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Vehicle</th>
                <th className="px-6 py-3 text-right font-medium">Status</th>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentJobs.map((job) => (
                <TableRow key={job.id} className="border-t border-gray-100 text-sm">
                  <TableCell className="px-6 py-3 font-medium text-charcoal">{job.number}</TableCell>
                  <TableCell className="px-4 py-3 text-gray-600">{customerName(job.customerId)}</TableCell>
                  <TableCell className="px-4 py-3 text-gray-600">{vehicleName(job.vehicleId)}</TableCell>
                  <TableCell className="px-6 py-3 text-right">
                    <Badge tone={jobStatusTone[job.status]}>{titleCase(job.status)}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
            <h2 className="text-base font-semibold text-charcoal">Payments to collect</h2>
            <Link href="/invoices" className="text-sm font-medium text-primary hover:underline">
              View invoices
            </Link>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="text-left text-xs uppercase tracking-wider text-gray-400">
                <th className="px-6 py-3 font-medium">Invoice</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-6 py-3 text-right font-medium">Due</th>
              </TableRow>
            </TableHeader>
            <TableBody>
              {upcoming.length === 0 && (
                <TableRow>
                  <TableCell className="px-6 py-8 text-center text-sm text-gray-500">
                    No outstanding invoices. Everything is settled.
                  </TableCell>
                </TableRow>
              )}
              {upcoming.map(({ invoice, total, paid }) => (
                <TableRow key={invoice.id} className="border-t border-gray-100 text-sm">
                  <TableCell className="px-6 py-3 font-medium text-charcoal">{invoice.number}</TableCell>
                  <TableCell className="px-4 py-3 text-gray-600">{customerName(invoice.customerId)}</TableCell>
                  <TableCell className="px-4 py-3">
                    <Badge tone={invoiceStatusTone[invoice.status]}>{titleCase(invoice.status)}</Badge>
                  </TableCell>
                  <TableCell className="px-6 py-3 text-right font-medium text-charcoal">
                    {currency(Math.max(total - paid, 0))}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {topProducts.map((product) => (
          <div key={product.name} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-gray-500">
              <Package className="h-4 w-4" />
              <span className="text-xs font-medium uppercase tracking-wide">Top product</span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm font-semibold text-charcoal">{product.name}</p>
            <p className="mt-1 text-xs text-gray-500">
              {product.qty} sold · {currency(product.revenue)}
            </p>
          </div>
        ))}
        {topProducts.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-4 text-sm text-gray-500">
            Product sales will appear after your first invoice.
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link href="/customers" className="group rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:border-primary">
          <Users className="h-5 w-5 text-primary" />
          <p className="mt-2 text-sm font-semibold text-charcoal group-hover:text-primary">Add a customer</p>
          <p className="text-xs text-gray-500">Capture contact and vehicle details.</p>
        </Link>
        <Link href="/inventory" className="group rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:border-primary">
          <Package className="h-5 w-5 text-primary" />
          <p className="mt-2 text-sm font-semibold text-charcoal group-hover:text-primary">Receive stock</p>
          <p className="text-xs text-gray-500">Update parts and accessories.</p>
        </Link>
        <Link href="/reports" className="group rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:border-primary">
          <IndianRupee className="h-5 w-5 text-primary" />
          <p className="mt-2 text-sm font-semibold text-charcoal group-hover:text-primary">Open reports</p>
          <p className="text-xs text-gray-500">Revenue, expenses and GST summary.</p>
        </Link>
      </div>
    </div>
  )
}
