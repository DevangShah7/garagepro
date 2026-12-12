'use client'

import { useMemo, useState } from 'react'
import { Building2, Plus, Search, ShoppingCart, Trash2, Truck } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog, Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { createId, currency, date, today } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Purchase, PurchaseItem, Supplier } from '@/lib/types'

const statusTone = {
  DRAFT: 'gray',
  FINALIZED: 'green',
  CANCELLED: 'red',
} as const

export default function PurchasesPage() {
  const { data, upsert, remove, nextNumber } = useStore()
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Purchase | null>(null)
  const [supplierId, setSupplierId] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(today())
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState('')
  const [items, setItems] = useState<PurchaseItem[]>([])
  const [status, setStatus] = useState<Purchase['status']>('DRAFT')
  const [amountPaid, setAmountPaid] = useState('0')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteTarget, setDeleteTarget] = useState<Purchase | null>(null)
  const [suppliersOpen, setSuppliersOpen] = useState(false)
  const [supplierForm, setSupplierForm] = useState({ name: '', contactPerson: '', phone: '', email: '', gstin: '', address: '' })
  const [supplierError, setSupplierError] = useState<string | null>(null)

  const supplier = (id: string) => data.suppliers.find((s) => s.id === id)
  const purchaseTotals = (purchase: Purchase) => {
    const base = purchase.items.reduce((sum, item) => sum + item.quantity * item.purchasePrice, 0)
    const taxAmount = purchase.items.reduce(
      (sum, item) => sum + item.quantity * item.purchasePrice * (item.taxRate / 100),
      0
    )
    return { base, taxAmount, grandTotal: base + taxAmount }
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return [...data.purchases]
      .filter((purchase) => {
        if (!term) return true
        return [purchase.number, supplier(purchase.supplierId)?.name, purchase.supplierInvoiceNumber]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(term)
      })
      .sort((a, b) => +new Date(b.date) - +new Date(a.date))
  }, [data.purchases, data.suppliers, search])

  const payable = data.purchases
    .filter((p) => p.status !== 'CANCELLED')
    .reduce((sum, p) => sum + Math.max(purchaseTotals(p).grandTotal - p.amountPaid, 0), 0)
  const thisMonthSpend = data.purchases
    .filter((p) => p.status === 'FINALIZED' && p.date.slice(0, 7) === today().slice(0, 7))
    .reduce((sum, p) => sum + purchaseTotals(p).grandTotal, 0)
  const draftCount = data.purchases.filter((p) => p.status === 'DRAFT').length

  const openCreate = () => {
    setEditing(null)
    setSupplierId(data.suppliers[0]?.id ?? '')
    setPurchaseDate(today())
    setSupplierInvoiceNumber('')
    setItems([])
    setStatus('DRAFT')
    setAmountPaid('0')
    setNotes('')
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (purchase: Purchase) => {
    setEditing(purchase)
    setSupplierId(purchase.supplierId)
    setPurchaseDate(purchase.date)
    setSupplierInvoiceNumber(purchase.supplierInvoiceNumber ?? '')
    setItems(purchase.items)
    setStatus(purchase.status)
    setAmountPaid(String(purchase.amountPaid))
    setNotes(purchase.notes ?? '')
    setErrors({})
    setModalOpen(true)
  }

  const addItem = (productId: string) => {
    const product = data.products.find((p) => p.id === productId)
    if (!product) return
    const existing = items.find((item) => item.productId === productId)
    if (existing) {
      setItems(items.map((item) => (item.productId === productId ? { ...item, quantity: item.quantity + 1 } : item)))
      return
    }
    setItems([
      ...items,
      {
        id: createId('pi-'),
        productId,
        name: product.name,
        quantity: 1,
        purchasePrice: product.purchasePrice,
        taxRate: product.taxRate,
      },
    ])
  }

  const updateItem = (id: string, patch: Partial<PurchaseItem>) => {
    setItems(items.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  const draftTotals = (() => {
    const base = items.reduce((sum, item) => sum + item.quantity * item.purchasePrice, 0)
    const tax = items.reduce((sum, item) => sum + item.quantity * item.purchasePrice * (item.taxRate / 100), 0)
    return { base, tax, grandTotal: base + tax }
  })()

  const save = () => {
    const nextErrors: Record<string, string> = {}
    if (!supplierId) nextErrors.supplierId = 'Select a supplier'
    if (items.length === 0) nextErrors.items = 'Add at least one product'
    if (Number(amountPaid) > draftTotals.grandTotal) nextErrors.amountPaid = 'Paid amount cannot exceed grand total'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const record: Purchase = {
      id: editing?.id ?? createId('pur-'),
      number: editing?.number ?? nextNumber('purchase', purchaseDate),
      supplierId,
      date: purchaseDate,
      supplierInvoiceNumber: supplierInvoiceNumber.trim() || undefined,
      items,
      amountPaid: Number(amountPaid) || 0,
      status,
      notes: notes.trim() || undefined,
    }
    upsert('purchases', record)

    if (status === 'FINALIZED' && editing?.status !== 'FINALIZED') {
      items.forEach((item) => {
        const product = data.products.find((p) => p.id === item.productId)
        if (product) {
          upsert('products', {
            ...product,
            availableStock: product.availableStock + item.quantity,
            purchasePrice: item.purchasePrice,
          })
        }
      })
    }
    setModalOpen(false)
  }

  const addSupplier = () => {
    if (!supplierForm.name.trim() || !supplierForm.phone.trim()) {
      setSupplierError('Supplier name and phone are required.')
      return
    }
    const record: Supplier = {
      id: createId('sup-'),
      name: supplierForm.name.trim(),
      contactPerson: supplierForm.contactPerson.trim() || supplierForm.name.trim(),
      phone: supplierForm.phone.trim(),
      email: supplierForm.email.trim() || undefined,
      gstin: supplierForm.gstin.trim() || undefined,
      address: supplierForm.address.trim() || '—',
    }
    upsert('suppliers', record)
    setSupplierId(record.id)
    setSupplierForm({ name: '', contactPerson: '', phone: '', email: '', gstin: '', address: '' })
    setSupplierError(null)
    setSuppliersOpen(false)
  }

  return (
    <div>
      <PageHeader
        title="Purchases"
        subtitle="Purchase orders, supplier invoices and stock receiving."
        actions={
          <>
            <Button variant="secondary" onClick={() => setSuppliersOpen(true)}>
              <Building2 className="mr-2 h-4 w-4" /> Suppliers
            </Button>
            <Button onClick={openCreate} disabled={data.suppliers.length === 0}>
              <Plus className="mr-2 h-4 w-4" /> New purchase
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Supplier payable" value={currency(payable)} hint="Outstanding across purchases" tone={payable > 0 ? 'warning' : 'positive'} />
        <StatCard label="Spend this month" value={currency(thisMonthSpend)} hint="Finalised purchases" />
        <StatCard label="Draft purchases" value={draftCount} hint="Not yet received" />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search PO, supplier, invoice…" className="pl-9" />
        </div>
        <p className="text-sm text-gray-500">{filtered.length} purchases</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <th className="px-4 py-3 font-medium">Purchase</th>
              <th className="px-4 py-3 font-medium">Supplier</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Grand total</th>
              <th className="px-4 py-3 text-right font-medium">Balance</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell className="px-5 py-10 text-center text-gray-500">
                  <ShoppingCart className="mx-auto mb-2 h-6 w-6 text-gray-300" />
                  No purchases found.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((purchase) => {
              const totals = purchaseTotals(purchase)
              return (
                <TableRow key={purchase.id} className="border-t border-gray-100 hover:bg-gray-50">
                  <TableCell className="px-4 py-3">
                    <button type="button" onClick={() => openEdit(purchase)} className="text-left">
                      <p className="font-medium text-charcoal hover:text-primary">{purchase.number}</p>
                      <p className="text-xs text-gray-500">
                        {purchase.items.length} items
                        {purchase.supplierInvoiceNumber ? ` · ${purchase.supplierInvoiceNumber}` : ''}
                      </p>
                    </button>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-gray-600">{supplier(purchase.supplierId)?.name ?? '—'}</TableCell>
                  <TableCell className="px-4 py-3 text-gray-500">{date(purchase.date)}</TableCell>
                  <TableCell className="px-4 py-3">
                    <Badge tone={statusTone[purchase.status]}>{purchase.status}</Badge>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right font-medium text-charcoal">{currency(totals.grandTotal)}</TableCell>
                  <TableCell className={`px-4 py-3 text-right font-medium ${totals.grandTotal - purchase.amountPaid > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {currency(Math.max(totals.grandTotal - purchase.amountPaid, 0))}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(purchase)}
                      className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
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
        title={editing ? `Edit ${editing.number}` : 'New purchase order'}
        width="max-w-3xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save}>{editing ? 'Save purchase' : 'Create purchase'}</Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Supplier" error={errors.supplierId} required>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm"
              >
                <option value="">Select supplier</option>
                {data.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Purchase date">
              <Input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
            </Field>
            <Field label="Supplier invoice number">
              <Input value={supplierInvoiceNumber} onChange={(e) => setSupplierInvoiceNumber(e.target.value)} placeholder="Optional" />
            </Field>
            <Field label="Status">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Purchase['status'])}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm"
              >
                <option value="DRAFT">Draft</option>
                <option value="FINALIZED">Finalised (receive stock)</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </Field>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-charcoal">Products</h3>
              <select
                value=""
                onChange={(e) => addItem(e.target.value)}
                className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm"
              >
                <option value="">+ Add product</option>
                {data.products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-hidden rounded-lg border border-gray-200">
              <Table className="w-full text-sm">
                <TableHeader>
                  <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                    <th className="px-3 py-2 font-medium">Product</th>
                    <th className="w-20 px-2 py-2 text-right font-medium">Qty</th>
                    <th className="w-28 px-2 py-2 text-right font-medium">Cost</th>
                    <th className="w-16 px-2 py-2 text-right font-medium">GST</th>
                    <th className="w-28 px-3 py-2 text-right font-medium">Total</th>
                    <th className="w-10 px-2 py-2" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length === 0 && (
                    <TableRow>
                      <TableCell className="px-3 py-6 text-center text-sm text-gray-500">Add products to this purchase.</TableCell>
                    </TableRow>
                  )}
                  {items.map((item) => (
                    <TableRow key={item.id} className="border-t border-gray-100">
                      <TableCell className="px-3 py-2 font-medium text-charcoal">{item.name}</TableCell>
                      <TableCell className="px-2 py-2">
                        <Input type="number" min={1} value={String(item.quantity)} onChange={(e) => updateItem(item.id, { quantity: Math.max(Number(e.target.value) || 1, 1) })} className="px-2 py-1.5 text-right text-sm" />
                      </TableCell>
                      <TableCell className="px-2 py-2">
                        <Input type="number" value={String(item.purchasePrice)} onChange={(e) => updateItem(item.id, { purchasePrice: Math.max(Number(e.target.value) || 0, 0) })} className="px-2 py-1.5 text-right text-sm" />
                      </TableCell>
                      <TableCell className="px-2 py-2 text-right text-gray-600">{item.taxRate}%</TableCell>
                      <TableCell className="px-3 py-2 text-right font-medium text-charcoal">
                        {currency(item.quantity * item.purchasePrice * (1 + item.taxRate / 100))}
                      </TableCell>
                      <TableCell className="px-2 py-2">
                        <button type="button" onClick={() => setItems(items.filter((i) => i.id !== item.id))} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {errors.items && <p className="mt-1 text-xs text-red-600">{errors.items}</p>}
            <div className="mt-2 flex justify-end gap-6 text-sm">
              <span className="text-gray-500">GST: <span className="font-medium text-charcoal">{currency(draftTotals.tax)}</span></span>
              <span className="text-gray-500">Grand total: <span className="font-semibold text-charcoal">{currency(draftTotals.grandTotal)}</span></span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount paid to supplier" error={errors.amountPaid}>
              <Input type="number" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} />
            </Field>
            <Field label="Notes">
              <Input rows={1} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
          {status === 'FINALIZED' && editing?.status !== 'FINALIZED' && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 ring-1 ring-inset ring-emerald-200">
              Saving as finalised will add {items.reduce((sum, i) => sum + i.quantity, 0)} units to stock.
            </p>
          )}
        </div>
      </Modal>

      <Modal
        open={suppliersOpen}
        onClose={() => setSuppliersOpen(false)}
        title="Suppliers"
        description="Vendors you purchase parts from."
        width="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            {data.suppliers.map((s) => (
              <div key={s.id} className="flex items-start justify-between rounded-lg border border-gray-200 px-3 py-2 text-sm">
                <div>
                  <p className="font-medium text-charcoal">{s.name}</p>
                  <p className="text-xs text-gray-500">
                    {s.contactPerson} · {s.phone} {s.gstin ? `· ${s.gstin}` : ''}
                  </p>
                </div>
                <button type="button" onClick={() => remove('suppliers', s.id)} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {data.suppliers.length === 0 && <p className="text-sm text-gray-500">No suppliers yet.</p>}
          </div>
          <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-charcoal">
              <Truck className="h-4 w-4" /> Add supplier
            </p>
            {supplierError && <p className="mb-2 text-xs text-red-600">{supplierError}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <Input value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} placeholder="Supplier name" />
              <Input value={supplierForm.contactPerson} onChange={(e) => setSupplierForm({ ...supplierForm, contactPerson: e.target.value })} placeholder="Contact person" />
              <Input value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} placeholder="Phone" />
              <Input value={supplierForm.gstin} onChange={(e) => setSupplierForm({ ...supplierForm, gstin: e.target.value })} placeholder="GSTIN" />
              <Input value={supplierForm.email} onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })} placeholder="Email" />
              <Input value={supplierForm.address} onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })} placeholder="Address" />
            </div>
            <Button className="mt-3" onClick={addSupplier}>
              <Plus className="mr-1 h-4 w-4" /> Add supplier
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) remove('purchases', deleteTarget.id)
        }}
        title="Delete purchase?"
        message={`${deleteTarget?.number ?? 'This purchase'} will be removed. Stock already received will not be reversed.`}
      />
    </div>
  )
}

function Field({ label, error, required, children }: { label: string; error?: string; required?: boolean; children: React.ReactNode }) {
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
