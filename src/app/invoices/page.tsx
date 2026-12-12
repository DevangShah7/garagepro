'use client'

import { useMemo, useState } from 'react'
import { Eye, Pencil, Plus, Printer, Receipt, Search, Trash2, Wallet } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog, Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { LineItemsEditor } from '@/components/line-items-editor'
import { addDays, createId, currency, date, documentTotals, lineTotal, titleCase, today } from '@/lib/format'
import { invoicePaid, useStore } from '@/lib/store'
import { invoiceStatusTone, paymentMethodLabel } from '@/lib/status'
import type { Invoice, InvoiceStatus, LineItem, PaymentMethod } from '@/lib/types'

const statuses: InvoiceStatus[] = ['DRAFT', 'OPEN', 'PARTIALLY_PAID', 'PAID', 'CANCELLED']

interface FormState {
  customerId: string
  vehicleId: string
  status: InvoiceStatus
  date: string
  dueDate: string
  discountPercent: string
  notes: string
  termsConditions: string
  items: LineItem[]
}

const emptyForm: FormState = {
  customerId: '',
  vehicleId: '',
  status: 'DRAFT',
  date: today(),
  dueDate: addDays(15),
  discountPercent: '0',
  notes: '',
  termsConditions: '',
  items: [],
}

export default function InvoicesPage() {
  const { data, upsert, remove, nextNumber } = useStore()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Invoice | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null)
  const [detail, setDetail] = useState<Invoice | null>(null)
  const [payTarget, setPayTarget] = useState<Invoice | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI')
  const [payReference, setPayReference] = useState('')
  const [payDate, setPayDate] = useState(today())
  const [payError, setPayError] = useState<string | null>(null)

  const customer = (id: string) => data.customers.find((c) => c.id === id)
  const vehicle = (id?: string) => data.vehicles.find((v) => v.id === id)
  const paid = (id: string) => invoicePaid(id, data)
  const total = (invoice: Invoice) => documentTotals(invoice.items, invoice.discountPercent).total

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return [...data.invoices]
      .filter((invoice) => {
        if (statusFilter !== 'all' && invoice.status !== statusFilter) return false
        if (!term) return true
        return [
          invoice.number,
          customer(invoice.customerId)?.name,
          vehicle(invoice.vehicleId)?.registrationNumber,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(term)
      })
      .sort((a, b) => +new Date(b.date) - +new Date(a.date))
  }, [data.invoices, data.customers, data.vehicles, search, statusFilter])

  const activeInvoices = data.invoices.filter((i) => i.status !== 'CANCELLED')
  const billed = activeInvoices.reduce((sum, i) => sum + total(i), 0)
  const collected = activeInvoices.reduce((sum, i) => sum + paid(i.id), 0)
  const outstanding = Math.max(billed - collected, 0)

  const openCreate = () => {
    const firstCustomer = data.customers[0]
    setEditing(null)
    setForm({
      ...emptyForm,
      customerId: firstCustomer?.id ?? '',
      vehicleId: data.vehicles.find((v) => v.customerId === firstCustomer?.id)?.id ?? '',
      termsConditions: data.profile.termsConditions,
    })
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (invoice: Invoice) => {
    setEditing(invoice)
    setForm({
      customerId: invoice.customerId,
      vehicleId: invoice.vehicleId ?? '',
      status: invoice.status,
      date: invoice.date,
      dueDate: invoice.dueDate ?? '',
      discountPercent: String(invoice.discountPercent),
      notes: invoice.notes ?? '',
      termsConditions: invoice.termsConditions ?? '',
      items: invoice.items,
    })
    setErrors({})
    setModalOpen(true)
  }

  const stockShortage = (items: LineItem[]) => {
    const required = new Map<string, number>()
    items
      .filter((item) => item.kind === 'product')
      .forEach((item) => required.set(item.refId, (required.get(item.refId) ?? 0) + item.quantity))
    for (const [productId, qty] of required) {
      const product = data.products.find((p) => p.id === productId)
      if (!product) continue
      const alreadyDeducted = editing?.finalizedAt ? editing.items.filter((i) => i.refId === productId).reduce((s, i) => s + i.quantity, 0) : 0
      if (product.availableStock + alreadyDeducted < qty) {
        return `${product.name} — only ${product.availableStock} ${product.unit} in stock, ${qty} required.`
      }
    }
    return null
  }

  const productQuantities = (items: LineItem[]) => {
    const map = new Map<string, number>()
    items
      .filter((item) => item.kind === 'product')
      .forEach((item) => map.set(item.refId, (map.get(item.refId) ?? 0) + item.quantity))
    return map
  }

  const save = () => {
    const nextErrors: Record<string, string> = {}
    if (!form.customerId) nextErrors.customerId = 'Select a customer'
    if (form.items.length === 0) nextErrors.items = 'Add at least one part or service'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const wasFinalized = Boolean(editing?.finalizedAt)
    const finalizing = form.status !== 'DRAFT' && form.status !== 'CANCELLED'

    if (finalizing) {
      const shortage = stockShortage(form.items)
      if (shortage) {
        setErrors({ items: shortage })
        return
      }
    }

    const record: Invoice = {
      id: editing?.id ?? createId('inv-'),
      number: editing?.number ?? nextNumber('invoice', form.date),
      customerId: form.customerId,
      vehicleId: form.vehicleId || undefined,
      quotationId: editing?.quotationId,
      status: form.status,
      date: form.date,
      dueDate: form.dueDate || undefined,
      discountPercent: Number(form.discountPercent) || 0,
      notes: form.notes.trim() || undefined,
      termsConditions: form.termsConditions.trim() || undefined,
      items: form.items,
      finalizedAt: finalizing ? editing?.finalizedAt ?? new Date().toISOString() : undefined,
    }
    upsert('invoices', record)

    // Keep stock in sync with the invoice lifecycle.
    const previous = wasFinalized && editing ? productQuantities(editing.items) : new Map<string, number>()
    const next = finalizing ? productQuantities(record.items) : new Map<string, number>()
    const productIds = new Set<string>([...previous.keys(), ...next.keys()])
    productIds.forEach((productId) => {
      const delta = (next.get(productId) ?? 0) - (previous.get(productId) ?? 0)
      if (delta === 0) return
      const product = data.products.find((p) => p.id === productId)
      if (product) upsert('products', { ...product, availableStock: product.availableStock - delta })
    })
    setModalOpen(false)
  }

  const openPayment = (invoice: Invoice) => {
    const balance = Math.max(total(invoice) - paid(invoice.id), 0)
    setPayTarget(invoice)
    setPayAmount(String(Math.round(balance * 100) / 100))
    setPayMethod('UPI')
    setPayReference('')
    setPayDate(today())
    setPayError(null)
  }

  const recordPayment = () => {
    if (!payTarget) return
    const amount = Number(payAmount)
    const balance = Math.max(total(payTarget) - paid(payTarget.id), 0)
    if (!Number.isFinite(amount) || amount <= 0) {
      setPayError('Enter a valid payment amount.')
      return
    }
    if (amount > balance + 0.01) {
      setPayError(`Amount cannot exceed the balance of ${currency(balance)}.`)
      return
    }
    upsert('payments', {
      id: createId('pay-'),
      invoiceId: payTarget.id,
      customerId: payTarget.customerId,
      amount,
      method: payMethod,
      reference: payReference.trim() || undefined,
      date: payDate,
      notes: undefined,
    })
    const newPaid = paid(payTarget.id) + amount
    upsert('invoices', {
      ...payTarget,
      status: newPaid + 0.01 >= total(payTarget) ? 'PAID' : 'PARTIALLY_PAID',
    })
    setPayTarget(null)
  }

  return (
    <div>
      <PageHeader
        title="Billing & Invoices"
        subtitle="Create GST-compliant invoices, finalise stock and collect payments."
        actions={
          <Button onClick={openCreate} disabled={data.customers.length === 0}>
            <Plus className="mr-2 h-4 w-4" /> Create invoice
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total billed" value={currency(billed)} hint={`${activeInvoices.length} active invoices`} />
        <StatCard label="Collected" value={currency(collected)} hint="Payments received" tone="positive" />
        <StatCard label="Outstanding" value={currency(outstanding)} hint="Balance to collect" tone={outstanding > 0 ? 'warning' : 'positive'} />
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice, customer…" className="pl-9" />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | InvoiceStatus)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {titleCase(status)}
              </option>
            ))}
          </select>
        </div>
        <p className="text-sm text-gray-500">{filtered.length} invoices</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <th className="px-4 py-3 font-medium">Invoice</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Total</th>
              <th className="px-4 py-3 text-right font-medium">Balance</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell className="px-5 py-10 text-center text-gray-500">
                  <Receipt className="mx-auto mb-2 h-6 w-6 text-gray-300" />
                  No invoices found.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((invoice) => {
              const invoiceTotal = total(invoice)
              const invoicePaidAmount = paid(invoice.id)
              const balance = Math.max(invoiceTotal - invoicePaidAmount, 0)
              return (
                <TableRow key={invoice.id} className="border-t border-gray-100 hover:bg-gray-50">
                  <TableCell className="px-4 py-3">
                    <button type="button" onClick={() => setDetail(invoice)} className="text-left">
                      <p className="font-medium text-charcoal hover:text-primary">{invoice.number}</p>
                      <p className="text-xs text-gray-500">{invoice.items.length} items</p>
                    </button>
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <p className="text-gray-700">{customer(invoice.customerId)?.name ?? '—'}</p>
                    <p className="text-xs text-gray-500">{vehicle(invoice.vehicleId)?.registrationNumber ?? '—'}</p>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-gray-500">
                    {date(invoice.date)}
                    {invoice.dueDate && <p className="text-xs text-gray-400">Due {date(invoice.dueDate)}</p>}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <Badge tone={invoiceStatusTone[invoice.status]}>{titleCase(invoice.status)}</Badge>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right font-medium text-charcoal">{currency(invoiceTotal)}</TableCell>
                  <TableCell className={`px-4 py-3 text-right font-medium ${balance > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {currency(balance)}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {invoice.status !== 'PAID' && invoice.status !== 'CANCELLED' && invoice.status !== 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => openPayment(invoice)}
                          className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary/20"
                          title="Record payment"
                        >
                          <Wallet className="h-3 w-3" /> Pay
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDetail(invoice)}
                        className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-primary"
                        title="View / print"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(invoice)}
                        className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-primary"
                        title="Edit"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(invoice)}
                        className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.number}` : 'Create invoice'}
        width="max-w-4xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save}>{editing ? 'Save invoice' : 'Create invoice'}</Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Customer" error={errors.customerId} required>
              <select
                value={form.customerId}
                onChange={(e) => {
                  const customerId = e.target.value
                  const linkedVehicle = data.vehicles.find((v) => v.customerId === customerId)
                  setForm({ ...form, customerId, vehicleId: linkedVehicle?.id ?? '' })
                }}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">Select customer</option>
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.mobileNumber}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Vehicle">
              <select
                value={form.vehicleId}
                onChange={(e) => setForm({ ...form, vehicleId: e.target.value })}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">No vehicle</option>
                {data.vehicles
                  .filter((v) => v.customerId === form.customerId)
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.registrationNumber} — {v.manufacturer} {v.model}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Invoice status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as InvoiceStatus })}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {titleCase(status)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Overall discount (%)">
              <Input type="number" value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} />
            </Field>
            <Field label="Invoice date">
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </Field>
            <Field label="Due date">
              <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </Field>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-charcoal">Line items</h3>
              {form.status !== 'DRAFT' && (
                <span className="text-xs text-amber-600">Saving as finalised will deduct stock for parts.</span>
              )}
            </div>
            <LineItemsEditor items={form.items} onChange={(items) => setForm({ ...form, items })} products={data.products} services={data.services} />
            {errors.items && <p className="mt-1 text-xs text-red-600">{errors.items}</p>}
            <div className="mt-3 flex justify-end gap-6 text-sm">
              <span className="text-gray-500">
                GST: <span className="font-medium text-charcoal">{currency(documentTotals(form.items, Number(form.discountPercent) || 0).tax)}</span>
              </span>
              <span className="text-gray-500">
                Total: <span className="text-base font-semibold text-charcoal">{currency(documentTotals(form.items, Number(form.discountPercent) || 0).total)}</span>
              </span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Notes">
              <Input rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>
            <Field label="Terms & conditions">
              <Input rows={2} value={form.termsConditions} onChange={(e) => setForm({ ...form, termsConditions: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `Invoice ${detail.number}` : 'Invoice'}
        width="max-w-3xl"
        footer={
          detail ? (
            <>
              {detail.status !== 'PAID' && detail.status !== 'CANCELLED' && detail.status !== 'DRAFT' && (
                <Button onClick={() => { const target = detail; setDetail(null); openPayment(target) }}>
                  <Wallet className="mr-1 h-4 w-4" /> Record payment
                </Button>
              )}
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="mr-1 h-4 w-4" /> Print / PDF
              </Button>
            </>
          ) : undefined
        }
      >
        {detail && <InvoicePreview invoice={detail} />}
      </Modal>

      <Modal
        open={!!payTarget}
        onClose={() => setPayTarget(null)}
        title="Record payment"
        description={payTarget ? `${payTarget.number} · balance ${currency(Math.max(total(payTarget) - paid(payTarget.id), 0))}` : ''}
        width="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayTarget(null)}>
              Cancel
            </Button>
            <Button onClick={recordPayment}>Save payment</Button>
          </>
        }
      >
        <div className="space-y-4">
          {payError && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-200">{payError}</div>
          )}
          <Field label="Amount (₹)" required>
            <Input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
          </Field>
          <Field label="Payment method">
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm"
            >
              {Object.entries(paymentMethodLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Reference / transaction ID">
            <Input value={payReference} onChange={(e) => setPayReference(e.target.value)} placeholder="Optional" />
          </Field>
          <Field label="Payment date">
            <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            if (deleteTarget.finalizedAt) {
              deleteTarget.items
                .filter((item) => item.kind === 'product')
                .forEach((item) => {
                  const product = data.products.find((p) => p.id === item.refId)
                  if (product) upsert('products', { ...product, availableStock: product.availableStock + item.quantity })
                })
            }
            data.payments.filter((p) => p.invoiceId === deleteTarget.id).forEach((p) => remove('payments', p.id))
            remove('invoices', deleteTarget.id)
          }
        }}
        title="Delete invoice?"
        message={`${deleteTarget?.number ?? 'This invoice'} and its payments will be permanently deleted. Stock reserved by this invoice will be returned.`}
      />
    </div>
  )
}

function InvoicePreview({ invoice }: { invoice: Invoice }) {
  const { data } = useStore()
  const customer = data.customers.find((c) => c.id === invoice.customerId)
  const vehicle = data.vehicles.find((v) => v.id === invoice.vehicleId)
  const totals = documentTotals(invoice.items, invoice.discountPercent)
  const profile = data.profile
  const half = totals.tax / 2
  const paidAmount = data.payments.filter((p) => p.invoiceId === invoice.id).reduce((s, p) => s + p.amount, 0)
  const balance = Math.max(totals.total - paidAmount, 0)
  const paidWith = data.payments.filter((p) => p.invoiceId === invoice.id)

  return (
    <div className="print-area rounded-lg border border-gray-200 p-6 text-sm">
      <div className="flex items-start justify-between border-b border-gray-200 pb-4">
        <div>
          <p className="text-xl font-bold text-charcoal">{profile.name}</p>
          <p className="text-gray-500">{profile.address}</p>
          <p className="text-gray-500">
            {profile.state} — {profile.pinCode} · {profile.phone}
          </p>
          <p className="text-gray-500">GSTIN: {profile.gstin}</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold uppercase tracking-wide text-primary">Tax Invoice</p>
          <p className="mt-1 font-medium text-charcoal">{invoice.number}</p>
          <p className="text-gray-500">Date: {date(invoice.date)}</p>
          {invoice.dueDate && <p className="text-gray-500">Due: {date(invoice.dueDate)}</p>}
          <p className="mt-1">
            <Badge tone={invoiceStatusTone[invoice.status]}>{titleCase(invoice.status)}</Badge>
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Bill to</p>
          <p className="mt-1 font-medium text-charcoal">{customer?.name ?? '—'}</p>
          <p className="text-gray-500">{customer?.mobileNumber}</p>
          <p className="text-gray-500">
            {customer?.address}, {customer?.city}
          </p>
          <p className="text-gray-500">
            {customer?.state} — {customer?.pinCode}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Vehicle</p>
          {vehicle ? (
            <>
              <p className="mt-1 font-medium text-charcoal">
                {vehicle.manufacturer} {vehicle.model} {vehicle.variant ? `(${vehicle.variant})` : ''}
              </p>
              <p className="text-gray-500">{vehicle.registrationNumber}</p>
              <p className="text-gray-500">{vehicle.fuelType} · {vehicle.year}</p>
            </>
          ) : (
            <p className="mt-1 text-gray-500">—</p>
          )}
        </div>
      </div>

      <table className="mt-5 w-full text-left text-sm">
        <thead>
          <tr className="border-y border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
            <th className="px-2 py-2 font-medium">Description</th>
            <th className="px-2 py-2 text-right font-medium">Qty</th>
            <th className="px-2 py-2 text-right font-medium">Rate</th>
            <th className="px-2 py-2 text-right font-medium">GST</th>
            <th className="px-2 py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item) => (
            <tr key={item.id} className="border-b border-gray-100">
              <td className="px-2 py-2">
                <p className="font-medium text-charcoal">{item.name}</p>
                <p className="text-xs capitalize text-gray-400">{item.kind}</p>
              </td>
              <td className="px-2 py-2 text-right text-gray-600">{item.quantity}</td>
              <td className="px-2 py-2 text-right text-gray-600">{currency(item.unitPrice)}</td>
              <td className="px-2 py-2 text-right text-gray-600">{item.taxRate}%</td>
              <td className="px-2 py-2 text-right font-medium text-charcoal">{currency(lineTotal(item).total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex justify-end">
        <div className="w-full max-w-xs space-y-1 text-sm">
          <Row label="Subtotal" value={currency(totals.gross)} />
          {totals.discount > 0 && <Row label="Discount" value={`- ${currency(totals.discount)}`} />}
          <Row label="Taxable value" value={currency(totals.taxable)} />
          {profile.useIgst ? (
            <Row label={`IGST (${profile.igstRate}%)`} value={currency(totals.tax)} />
          ) : (
            <>
              <Row label={`CGST (${profile.cgstRate}%)`} value={currency(half)} />
              <Row label={`SGST (${profile.sgstRate}%)`} value={currency(half)} />
            </>
          )}
          <div className="flex justify-between border-t border-gray-200 pt-1 text-base font-bold text-charcoal">
            <span>Total</span>
            <span>{currency(totals.total)}</span>
          </div>
          <Row label="Paid" value={currency(paidAmount)} />
          <div className="flex justify-between font-semibold text-primary">
            <span>Balance due</span>
            <span>{currency(balance)}</span>
          </div>
        </div>
      </div>

      {paidWith.length > 0 && (
        <div className="mt-4 border-t border-gray-200 pt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Payments</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {paidWith.map((payment) => (
              <span key={payment.id} className="rounded bg-gray-100 px-2 py-1 text-xs text-gray-600">
                {date(payment.date)} · {paymentMethodLabel[payment.method]} · {currency(payment.amount)}
              </span>
            ))}
          </div>
        </div>
      )}

      {invoice.termsConditions && (
        <p className="mt-4 border-t border-gray-200 pt-3 text-xs text-gray-500">{invoice.termsConditions}</p>
      )}
      <p className="mt-4 text-center text-xs text-gray-400">
        This is a computer-generated invoice from {profile.name}.
      </p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-gray-600">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}

function Field({
  label,
  error,
  required,
  children,
}: {
  label: string
  error?: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  )
}
