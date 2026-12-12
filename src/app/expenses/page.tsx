'use client'

import { useMemo, useState } from 'react'
import { Pencil, Plus, Receipt, Search, Trash2 } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog, Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { createId, currency, date, today } from '@/lib/format'
import { useStore } from '@/lib/store'
import { expenseCategoryLabel, paymentMethodLabel } from '@/lib/status'
import type { Expense, ExpenseCategory, PaymentMethod } from '@/lib/types'

const categories = Object.keys(expenseCategoryLabel) as ExpenseCategory[]

const emptyForm = {
  category: 'MISCELLANEOUS' as ExpenseCategory,
  title: '',
  amount: '',
  method: 'UPI' as PaymentMethod,
  date: today(),
  description: '',
}

export default function ExpensesPage() {
  const { data, upsert, remove } = useStore()
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return [...data.expenses]
      .filter((expense) => {
        if (categoryFilter !== 'all' && expense.category !== categoryFilter) return false
        if (!term) return true
        return [expense.title, expense.description, expense.category, expense.method]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(term)
      })
      .sort((a, b) => +new Date(b.date) - +new Date(a.date))
  }, [data.expenses, search, categoryFilter])

  const total = data.expenses.reduce((sum, e) => sum + e.amount, 0)
  const thisMonth = data.expenses
    .filter((e) => e.date.slice(0, 7) === today().slice(0, 7))
    .reduce((sum, e) => sum + e.amount, 0)
  const largest = data.expenses.reduce((max, e) => Math.max(max, e.amount), 0)

  const byCategory = categories
    .map((category) => ({
      category,
      total: data.expenses.filter((e) => e.category === category).reduce((sum, e) => sum + e.amount, 0),
    }))
    .filter((row) => row.total > 0)
    .sort((a, b) => b.total - a.total)
  const chartMax = Math.max(...byCategory.map((r) => r.total), 1)

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (expense: Expense) => {
    setEditing(expense)
    setForm({
      category: expense.category,
      title: expense.title,
      amount: String(expense.amount),
      method: expense.method,
      date: expense.date,
      description: expense.description ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const save = () => {
    const nextErrors: Record<string, string> = {}
    if (!form.title.trim()) nextErrors.title = 'Title is required'
    if (!form.amount || Number(form.amount) <= 0) nextErrors.amount = 'Enter a valid amount'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const record: Expense = {
      id: editing?.id ?? createId('exp-'),
      category: form.category,
      title: form.title.trim(),
      amount: Number(form.amount),
      method: form.method,
      date: form.date,
      description: form.description.trim() || undefined,
    }
    upsert('expenses', record)
    setModalOpen(false)
  }

  return (
    <div>
      <PageHeader
        title="Expenses"
        subtitle="Track workshop overheads, salaries and operating costs."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add expense
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total expenses" value={currency(total)} hint={`${data.expenses.length} entries`} />
        <StatCard label="This month" value={currency(thisMonth)} hint="Current calendar month" />
        <StatCard label="Largest expense" value={currency(largest)} hint="Single entry" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search expenses…" className="pl-9" />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseCategory)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
              >
                <option value="all">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {expenseCategoryLabel[category]}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-sm text-gray-500">{filtered.length} entries</p>
          </div>

          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <Table className="w-full text-sm">
              <TableHeader>
                <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
                  <th className="px-4 py-3 font-medium">Expense</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Paid via</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell className="px-5 py-10 text-center text-gray-500">
                      <Receipt className="mx-auto mb-2 h-6 w-6 text-gray-300" />
                      No expenses match this filter.
                    </TableCell>
                  </TableRow>
                )}
                {filtered.map((expense) => (
                  <TableRow key={expense.id} className="border-t border-gray-100 hover:bg-gray-50">
                    <TableCell className="px-4 py-3">
                      <p className="font-medium text-charcoal">{expense.title}</p>
                      {expense.description && <p className="text-xs text-gray-500">{expense.description}</p>}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <Badge tone="gray">{expenseCategoryLabel[expense.category]}</Badge>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-gray-500">{date(expense.date)}</TableCell>
                    <TableCell className="px-4 py-3 text-gray-600">{paymentMethodLabel[expense.method]}</TableCell>
                    <TableCell className="px-4 py-3 text-right font-medium text-charcoal">{currency(expense.amount)}</TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => openEdit(expense)} className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-primary" title="Edit">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(expense)} className="rounded-md p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" title="Delete">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-charcoal">Spend by category</h2>
          <div className="mt-4 space-y-3">
            {byCategory.map((row) => (
              <div key={row.category}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-gray-600">{expenseCategoryLabel[row.category]}</span>
                  <span className="font-medium text-charcoal">{currency(row.total)}</span>
                </div>
                <div className="h-2 rounded-full bg-gray-100">
                  <div className="h-2 rounded-full bg-primary" style={{ width: `${(row.total / chartMax) * 100}%` }} />
                </div>
              </div>
            ))}
            {byCategory.length === 0 && <p className="text-sm text-gray-500">No expenses recorded.</p>}
          </div>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit expense' : 'Add expense'}
        width="max-w-lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save}>{editing ? 'Save changes' : 'Add expense'}</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Title" error={errors.title} required>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Workshop rent — November" />
            </Field>
          </div>
          <Field label="Amount (₹)" error={errors.amount} required>
            <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </Field>
          <Field label="Date">
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Category">
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm"
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {expenseCategoryLabel[category]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Payment method">
            <select
              value={form.method}
              onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm"
            >
              {Object.entries(paymentMethodLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description">
              <Input rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) remove('expenses', deleteTarget.id)
        }}
        title="Delete expense?"
        message={`${deleteTarget?.title ?? 'This expense'} will be permanently deleted.`}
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
