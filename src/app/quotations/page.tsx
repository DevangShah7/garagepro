'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, FileText, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog, Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { LineItemsEditor } from '@/components/line-items-editor'
import { addDays, createId, currency, date, documentTotals, titleCase, today } from '@/lib/format'
import { useStore } from '@/lib/store'
import { quotationStatusTone } from '@/lib/status'
import type { Invoice, LineItem, Quotation, QuotationStatus } from '@/lib/types'

const statuses: QuotationStatus[] = ['DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'EXPIRED', 'CONVERTED']

interface FormState {
  customerId: string
  vehicleId: string
  status: QuotationStatus
  date: string
  expiryDate: string
  discountPercent: string
  notes: string
  items: LineItem[]
}

const emptyForm: FormState = {
  customerId: '',
  vehicleId: '',
  status: 'DRAFT',
  date: today(),
  expiryDate: addDays(7),
  discountPercent: '0',
  notes: '',
  items: [],
}

export default function QuotationsPage() {
  const { data, upsert, remove, nextNumber } = useStore()
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | QuotationStatus>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Quotation | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteTarget, setDeleteTarget] = useState<Quotation | null>(null)
  const [convertError, setConvertError] = useState<string | null>(null)

  const customerName = (id: string) => data.customers.find((c) => c.id === id)?.name ?? '—'
  const vehicleLabel = (id?: string) => {
    const vehicle = data.vehicles.find((v) => v.id === id)
    return vehicle ? vehicle.registrationNumber : '—'
  }
  const total = (q: Quotation) => documentTotals(q.items, q.discountPercent).total

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return [...data.quotations]
      .filter((q) => {
        if (statusFilter !== 'all' && q.status !== statusFilter) return false
        if (!term) return true
        return [q.number, customerName(q.customerId), vehicleLabel(q.vehicleId)].join(' ').toLowerCase().includes(term)
      })
      .sort((a, b) => +new Date(b.date) - +new Date(a.date))
  }, [data.quotations, data.customers, data.vehicles, search, statusFilter])

  const openValue = data.quotations
    .filter((q) => q.status === 'SENT' || q.status === 'APPROVED')
    .reduce((sum, q) => sum + total(q), 0)
  const approvedCount = data.quotations.filter((q) => q.status === 'APPROVED' || q.status === 'CONVERTED').length
  const conversion = data.quotations.length
    ? Math.round((data.quotations.filter((q) => q.status === 'CONVERTED').length / data.quotations.length) * 100)
    : 0

  const openCreate = () => {
    const customer = data.customers[0]
    setEditing(null)
    setForm({
      ...emptyForm,
      customerId: customer?.id ?? '',
      vehicleId: data.vehicles.find((v) => v.customerId === customer?.id)?.id ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (quotation: Quotation) => {
    setEditing(quotation)
    setForm({
      customerId: quotation.customerId,
      vehicleId: quotation.vehicleId ?? '',
      status: quotation.status,
      date: quotation.date,
      expiryDate: quotation.expiryDate ?? '',
      discountPercent: String(quotation.discountPercent),
      notes: quotation.notes ?? '',
      items: quotation.items,
    })
    setErrors({})
    setModalOpen(true)
  }

  const save = () => {
    const nextErrors: Record<string, string> = {}
    if (!form.customerId) nextErrors.customerId = 'Select a customer'
    if (form.items.length === 0) nextErrors.items = 'Add at least one part or service'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const record: Quotation = {
      id: editing?.id ?? createId('q-'),
      number: editing?.number ?? nextNumber('quote', form.date),
      customerId: form.customerId,
      vehicleId: form.vehicleId || undefined,
      status: form.status,
      date: form.date,
      expiryDate: form.expiryDate || undefined,
      discountPercent: Number(form.discountPercent) || 0,
      notes: form.notes.trim() || undefined,
      items: form.items,
    }
    upsert('quotations', record)
    setModalOpen(false)
  }

  const convert = (quotation: Quotation) => {
    const required = new Map<string, number>()
    quotation.items
      .filter((item) => item.kind === 'product')
      .forEach((item) => required.set(item.refId, (required.get(item.refId) ?? 0) + item.quantity))

    for (const [productId, qty] of required) {
      const product = data.products.find((p) => p.id === productId)
      if (!product) continue
      if (product.availableStock < qty) {
        setConvertError(
          `${quotation.number} cannot be invoiced — ${product.name} has only ${product.availableStock} ${product.unit} in stock but the quotation needs ${qty}.`
        )
        return
      }
    }

    const invoice: Invoice = {
      id: createId('inv-'),
      number: nextNumber('invoice'),
      customerId: quotation.customerId,
      vehicleId: quotation.vehicleId,
      quotationId: quotation.id,
      status: 'OPEN',
      date: today(),
      dueDate: addDays(15),
      discountPercent: quotation.discountPercent,
      notes: quotation.notes,
      termsConditions: data.profile.termsConditions,
      finalizedAt: new Date().toISOString(),
      items: quotation.items.map((item) => ({ ...item, id: createId('ii-') })),
    }
    upsert('invoices', invoice)
    required.forEach((qty, productId) => {
      const product = data.products.find((p) => p.id === productId)
      if (product) upsert('products', { ...product, availableStock: product.availableStock - qty })
    })
    upsert('quotations', { ...quotation, status: 'CONVERTED' })
    setConvertError(null)
    router.push('/invoices')
  }

  return (
    <div>
      <PageHeader
        title="Quotations"
        subtitle="Prepare estimates, send them to customers and convert approved work to invoices."
        actions={
          <Button onClick={openCreate} disabled={data.customers.length === 0}>
            <Plus className="mr-2 h-4 w-4" /> New quotation
          </Button>
        }
      />

      {convertError && (
        <div className="mb-4 flex items-start justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-inset ring-red-200">
          <span>{convertError}</span>
          <button
            type="button"
            onClick={() => setConvertError(null)}
            className="rounded p-0.5 text-red-500 hover:bg-red-100"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Open pipeline" value={currency(openValue)} hint="Sent or approved quotations" />
        <StatCard label="Approved / converted" value={approvedCount} hint={`${data.quotations.length} quotations total`} tone="positive" />
        <StatCard label="Conversion rate" value={`${conversion}%`} hint="Quotations converted to invoices" />
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search quotation, customer…" className="pl-9" />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | QuotationStatus)}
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
        <p className="text-sm text-gray-500">{filtered.length} quotations</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <th className="px-4 py-3 font-medium">Quotation</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Total</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell className="px-5 py-10 text-center text-gray-500">
                  <FileText className="mx-auto mb-2 h-6 w-6 text-gray-300" />
                  No quotations found.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((quotation) => (
              <TableRow key={quotation.id} className="border-t border-gray-100 hover:bg-gray-50">
                <TableCell className="px-4 py-3">
                  <button type="button" onClick={() => openEdit(quotation)} className="text-left">
                    <p className="font-medium text-charcoal hover:text-primary">{quotation.number}</p>
                    <p className="text-xs text-gray-500">
                      {vehicleLabel(quotation.vehicleId)} · {quotation.items.length} items
                    </p>
                  </button>
                </TableCell>
                <TableCell className="px-4 py-3 text-gray-600">{customerName(quotation.customerId)}</TableCell>
                <TableCell className="px-4 py-3 text-gray-500">
                  {date(quotation.date)}
                  {quotation.expiryDate && <p className="text-xs text-gray-400">Valid till {date(quotation.expiryDate)}</p>}
                </TableCell>
                <TableCell className="px-4 py-3">
                  <Badge tone={quotationStatusTone[quotation.status]}>{titleCase(quotation.status)}</Badge>
                </TableCell>
                <TableCell className="px-4 py-3 text-right font-medium text-charcoal">{currency(total(quotation))}</TableCell>
                <TableCell className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {quotation.status !== 'CONVERTED' && (
                      <button
                        type="button"
                        onClick={() => convert(quotation)}
                        className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary/20"
                        title="Convert to invoice"
                      >
                        Invoice <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(quotation)}
                      className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-primary"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(quotation)}
                      className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.number}` : 'New quotation'}
        width="max-w-4xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save}>{editing ? 'Save quotation' : 'Create quotation'}</Button>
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
                  const vehicle = data.vehicles.find((v) => v.customerId === customerId)
                  setForm({ ...form, customerId, vehicleId: vehicle?.id ?? '' })
                }}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">Select customer</option>
                {data.customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name} — {customer.mobileNumber}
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
                  .map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.registrationNumber} — {vehicle.manufacturer} {vehicle.model}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as QuotationStatus })}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {titleCase(status)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Quotation date">
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </Field>
            <Field label="Valid until">
              <Input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} />
            </Field>
            <Field label="Overall discount (%)">
              <Input type="number" value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} />
            </Field>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-charcoal">Items</h3>
            <LineItemsEditor items={form.items} onChange={(items) => setForm({ ...form, items })} products={data.products} services={data.services} />
            {errors.items && <p className="mt-1 text-xs text-red-600">{errors.items}</p>}
            <div className="mt-2 flex justify-end gap-6 text-sm">
              <span className="text-gray-500">
                Tax: <span className="font-medium text-charcoal">{currency(documentTotals(form.items, Number(form.discountPercent) || 0).tax)}</span>
              </span>
              <span className="text-gray-500">
                Total: <span className="text-base font-semibold text-charcoal">{currency(documentTotals(form.items, Number(form.discountPercent) || 0).total)}</span>
              </span>
            </div>
          </div>

          <Field label="Notes">
            <Input rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) remove('quotations', deleteTarget.id)
        }}
        title="Delete quotation?"
        message={`${deleteTarget?.number ?? 'This quotation'} will be permanently deleted.`}
      />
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
