'use client'

import { useMemo, useState } from 'react'
import { Plus, Search, Trash2, Wallet } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog, Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { createId, currency, date, documentTotals, titleCase, today } from '@/lib/format'
import { invoicePaid, useStore } from '@/lib/store'
import { invoiceStatusTone, paymentMethodLabel } from '@/lib/status'
import type { Invoice, PaymentMethod } from '@/lib/types'

export default function PaymentsPage() {
  const { data, upsert, remove } = useStore()
  const [search, setSearch] = useState('')
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [invoiceId, setInvoiceId] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('UPI')
  const [reference, setReference] = useState('')
  const [payDate, setPayDate] = useState(today())
  const [error, setError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  const invoice = (id: string) => data.invoices.find((i) => i.id === id)
  const customerName = (id: string) => data.customers.find((c) => c.id === id)?.name ?? '—'
  const total = (inv: Invoice) => documentTotals(inv.items, inv.discountPercent).total

  const outstandingInvoices = data.invoices.filter(
    (inv) => inv.status === 'OPEN' || inv.status === 'PARTIALLY_PAID'
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return [...data.payments]
      .filter((payment) => {
        if (methodFilter !== 'all' && payment.method !== methodFilter) return false
        if (!term) return true
        return [
          invoice(payment.invoiceId)?.number,
          customerName(payment.customerId),
          payment.reference,
          payment.method,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(term)
      })
      .sort((a, b) => +new Date(b.date) - +new Date(a.date))
  }, [data.payments, data.invoices, data.customers, search, methodFilter])

  const totalCollected = data.payments.reduce((sum, p) => sum + p.amount, 0)
  const thisMonth = new Date().toISOString().slice(0, 7)
  const monthCollected = data.payments
    .filter((p) => p.date.slice(0, 7) === thisMonth)
    .reduce((sum, p) => sum + p.amount, 0)
  const outstanding = outstandingInvoices.reduce(
    (sum, inv) => sum + Math.max(total(inv) - invoicePaid(inv.id, data), 0),
    0
  )

  const selectedInvoice = invoiceId ? invoice(invoiceId) : undefined
  const selectedBalance = selectedInvoice ? Math.max(total(selectedInvoice) - invoicePaid(selectedInvoice.id, data), 0) : 0

  const openCreate = () => {
    const first = outstandingInvoices[0]
    setInvoiceId(first?.id ?? '')
    setAmount(first ? String(Math.round(Math.max(total(first) - invoicePaid(first.id, data), 0) * 100) / 100) : '')
    setMethod('UPI')
    setReference('')
    setPayDate(today())
    setError(null)
    setModalOpen(true)
  }

  const selectInvoice = (id: string) => {
    setInvoiceId(id)
    const inv = invoice(id)
    if (inv) setAmount(String(Math.round(Math.max(total(inv) - invoicePaid(inv.id, data), 0) * 100) / 100))
  }

  const save = () => {
    if (!selectedInvoice) {
      setError('Select an invoice.')
      return
    }
    const value = Number(amount)
    const balance = Math.max(total(selectedInvoice) - invoicePaid(selectedInvoice.id, data), 0)
    if (!Number.isFinite(value) || value <= 0) {
      setError('Enter a valid amount.')
      return
    }
    if (value > balance + 0.01) {
      setError(`Amount cannot exceed the balance of ${currency(balance)}.`)
      return
    }
    upsert('payments', {
      id: createId('pay-'),
      invoiceId: selectedInvoice.id,
      customerId: selectedInvoice.customerId,
      amount: value,
      method,
      reference: reference.trim() || undefined,
      date: payDate,
      notes: undefined,
    })
    const newPaid = invoicePaid(selectedInvoice.id, data) + value
    upsert('invoices', {
      ...selectedInvoice,
      status: newPaid + 0.01 >= total(selectedInvoice) ? 'PAID' : 'PARTIALLY_PAID',
    })
    setModalOpen(false)
  }

  const deletePayment = (paymentId: string) => {
    const payment = data.payments.find((p) => p.id === paymentId)
    if (!payment) return
    const inv = invoice(payment.invoiceId)
    remove('payments', paymentId)
    if (inv) {
      const remaining = invoicePaid(inv.id, data) - payment.amount
      const invoiceTotal = total(inv)
      const status =
        remaining <= 0.01 ? 'OPEN' : remaining + 0.01 >= invoiceTotal ? 'PAID' : 'PARTIALLY_PAID'
      upsert('invoices', { ...inv, status })
    }
    setDeleteTarget(null)
  }

  return (
    <div>
      <PageHeader
        title="Payments"
        subtitle="Record customer payments and track collections against invoices."
        actions={
          <Button onClick={openCreate} disabled={outstandingInvoices.length === 0}>
            <Plus className="mr-2 h-4 w-4" /> Record payment
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total collected" value={currency(totalCollected)} hint={`${data.payments.length} payments`} tone="positive" />
        <StatCard label="Collected this month" value={currency(monthCollected)} hint="Current calendar month" />
        <StatCard label="Still outstanding" value={currency(outstanding)} hint={`${outstandingInvoices.length} open invoices`} tone={outstanding > 0 ? 'warning' : 'positive'} />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice, customer, reference…" className="pl-9" />
          </div>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">All methods</option>
            {Object.entries(paymentMethodLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <p className="text-sm text-gray-500">{filtered.length} payments</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Invoice</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Method</th>
              <th className="px-4 py-3 font-medium">Reference</th>
              <th className="px-4 py-3 text-right font-medium">Amount</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell className="px-5 py-10 text-center text-gray-500">
                  <Wallet className="mx-auto mb-2 h-6 w-6 text-gray-300" />
                  No payments recorded yet.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((payment) => {
              const inv = invoice(payment.invoiceId)
              return (
                <TableRow key={payment.id} className="border-t border-gray-100 hover:bg-gray-50">
                  <TableCell className="px-4 py-3 text-gray-600">{date(payment.date)}</TableCell>
                  <TableCell className="px-4 py-3">
                    <p className="font-medium text-charcoal">{inv?.number ?? 'Deleted invoice'}</p>
                    {inv && <Badge tone={invoiceStatusTone[inv.status]}>{titleCase(inv.status)}</Badge>}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-gray-600">{customerName(payment.customerId)}</TableCell>
                  <TableCell className="px-4 py-3">
                    <Badge tone="gray">{paymentMethodLabel[payment.method]}</Badge>
                  </TableCell>
                  <TableCell className="px-4 py-3 font-mono text-xs text-gray-500">{payment.reference || '—'}</TableCell>
                  <TableCell className="px-4 py-3 text-right font-medium text-emerald-600">{currency(payment.amount)}</TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(payment.id)}
                      className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                      title="Delete payment"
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
        title="Record payment"
        width="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save}>Save payment</Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-200">{error}</div>
          )}
          <Field label="Invoice" required>
            <select
              value={invoiceId}
              onChange={(e) => selectInvoice(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm"
            >
              <option value="">Select invoice</option>
              {outstandingInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.number} — {customerName(inv.customerId)} · {currency(Math.max(total(inv) - invoicePaid(inv.id, data), 0))} due
                </option>
              ))}
            </select>
          </Field>
          {selectedInvoice && (
            <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
              Invoice total {currency(total(selectedInvoice))} · paid {currency(invoicePaid(selectedInvoice.id, data))} · balance{' '}
              <span className="font-semibold text-charcoal">{currency(selectedBalance)}</span>
            </p>
          )}
          <Field label="Amount (₹)" required>
            <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Payment method">
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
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
            <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Optional" />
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
          if (deleteTarget) deletePayment(deleteTarget)
        }}
        title="Delete payment?"
        message="The payment will be removed and the invoice balance will be recalculated."
      />
    </div>
  )
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </span>
      {children}
    </label>
  )
}
