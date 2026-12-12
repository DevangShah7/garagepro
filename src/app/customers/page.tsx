'use client'

import { useMemo, useState } from 'react'
import { Mail, MapPin, Pencil, Phone, Plus, Search, Trash2, Users } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal, ConfirmDialog } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { createId, date } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Customer } from '@/lib/types'

const emptyForm = {
  name: '',
  mobileNumber: '',
  alternatePhone: '',
  email: '',
  address: '',
  city: '',
  state: 'Maharashtra',
  pinCode: '',
  notes: '',
}

export default function CustomersPage() {
  const { data, upsert, remove } = useStore()
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null)
  const [detail, setDetail] = useState<Customer | null>(null)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return data.customers
    return data.customers.filter((c) =>
      [c.name, c.mobileNumber, c.email, c.city, c.state]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    )
  }, [data.customers, search])

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (customer: Customer) => {
    setEditing(customer)
    setForm({
      name: customer.name,
      mobileNumber: customer.mobileNumber,
      alternatePhone: customer.alternatePhone ?? '',
      email: customer.email ?? '',
      address: customer.address,
      city: customer.city,
      state: customer.state,
      pinCode: customer.pinCode,
      notes: customer.notes ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const save = () => {
    const nextErrors: Record<string, string> = {}
    if (!form.name.trim()) nextErrors.name = 'Name is required'
    if (!/^\d{10}$/.test(form.mobileNumber.trim())) nextErrors.mobileNumber = 'Enter a valid 10-digit mobile'
    if (!form.address.trim()) nextErrors.address = 'Address is required'
    if (!form.city.trim()) nextErrors.city = 'City is required'
    if (!form.state.trim()) nextErrors.state = 'State is required'
    if (!/^\d{6}$/.test(form.pinCode.trim())) nextErrors.pinCode = 'Enter a valid 6-digit PIN'
    const duplicate = data.customers.find(
      (c) => c.mobileNumber === form.mobileNumber.trim() && c.id !== editing?.id
    )
    if (duplicate) nextErrors.mobileNumber = 'Another customer already uses this mobile'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const record: Customer = {
      id: editing?.id ?? createId('c-'),
      name: form.name.trim(),
      mobileNumber: form.mobileNumber.trim(),
      alternatePhone: form.alternatePhone.trim() || undefined,
      email: form.email.trim() || undefined,
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pinCode: form.pinCode.trim(),
      notes: form.notes.trim() || undefined,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    }
    upsert('customers', record)
    setModalOpen(false)
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    const id = deleteTarget.id
    data.vehicles.filter((v) => v.customerId === id).forEach((v) => remove('vehicles', v.id))
    data.jobCards.filter((j) => j.customerId === id).forEach((j) => remove('jobCards', j.id))
    data.quotations.filter((q) => q.customerId === id).forEach((q) => remove('quotations', q.id))
    data.invoices.filter((i) => i.customerId === id).forEach((i) => remove('invoices', i.id))
    data.payments.filter((p) => p.customerId === id).forEach((p) => remove('payments', p.id))
    remove('customers', id)
    setDeleteTarget(null)
  }

  const vehicleCount = (id: string) => data.vehicles.filter((v) => v.customerId === id).length
  const invoiceTotal = (id: string) =>
    data.invoices.filter((i) => i.customerId === id && i.status !== 'CANCELLED').length

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle="Manage customer contacts, addresses and service history."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add customer
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, mobile, city…"
            className="pl-9"
          />
        </div>
        <p className="text-sm text-gray-500">
          {filtered.length} of {data.customers.length} customers
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <th className="px-5 py-3 font-medium">Customer</th>
              <th className="px-5 py-3 font-medium">Contact</th>
              <th className="px-5 py-3 font-medium">City</th>
              <th className="px-5 py-3 font-medium">Vehicles</th>
              <th className="px-5 py-3 font-medium">Invoices</th>
              <th className="px-5 py-3 font-medium">Since</th>
              <th className="px-5 py-3 text-right font-medium">Actions</th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell className="px-5 py-10 text-center text-gray-500">
                  <Users className="mx-auto mb-2 h-6 w-6 text-gray-300" />
                  No customers match your search.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((customer) => (
              <TableRow key={customer.id} className="border-t border-gray-100 hover:bg-gray-50">
                <TableCell className="px-5 py-3">
                  <button
                    type="button"
                    onClick={() => setDetail(customer)}
                    className="text-left font-medium text-charcoal hover:text-primary"
                  >
                    {customer.name}
                  </button>
                  {customer.notes && (
                    <p className="mt-0.5 max-w-[220px] truncate text-xs text-gray-400">{customer.notes}</p>
                  )}
                </TableCell>
                <TableCell className="px-5 py-3 text-gray-600">
                  <p>{customer.mobileNumber}</p>
                  {customer.email && <p className="text-xs text-gray-400">{customer.email}</p>}
                </TableCell>
                <TableCell className="px-5 py-3 text-gray-600">
                  {customer.city}, {customer.state}
                </TableCell>
                <TableCell className="px-5 py-3">
                  <Badge tone={vehicleCount(customer.id) > 0 ? 'blue' : 'gray'}>
                    {vehicleCount(customer.id)}
                  </Badge>
                </TableCell>
                <TableCell className="px-5 py-3 text-gray-600">{invoiceTotal(customer.id)}</TableCell>
                <TableCell className="px-5 py-3 text-gray-500">{date(customer.createdAt)}</TableCell>
                <TableCell className="px-5 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(customer)}
                      className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-primary"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(customer)}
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
        title={editing ? 'Edit customer' : 'Add customer'}
        description="Customer details are used across job cards, quotations and invoices."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save}>{editing ? 'Save changes' : 'Add customer'}</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" error={errors.name} required>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Rohit Sharma" />
          </Field>
          <Field label="Mobile number" error={errors.mobileNumber} required>
            <Input
              value={form.mobileNumber}
              onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
              placeholder="9876543210"
              maxLength={10}
            />
          </Field>
          <Field label="Alternate phone">
            <Input
              value={form.alternatePhone}
              onChange={(e) => setForm({ ...form, alternatePhone: e.target.value })}
              placeholder="Optional"
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Optional"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Address" error={errors.address} required>
              <Input
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Flat / street / area"
              />
            </Field>
          </div>
          <Field label="City" error={errors.city} required>
            <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Mumbai" />
          </Field>
          <Field label="State" error={errors.state} required>
            <Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} placeholder="Maharashtra" />
          </Field>
          <Field label="PIN code" error={errors.pinCode} required>
            <Input
              value={form.pinCode}
              onChange={(e) => setForm({ ...form, pinCode: e.target.value })}
              placeholder="400053"
              maxLength={6}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Notes">
              <Input
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Preferences, reminders…"
              />
            </Field>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.name ?? 'Customer'}
        description="Customer profile and vehicles"
      >
        {detail && (
          <div className="space-y-5">
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <p className="flex items-center gap-2 text-gray-600">
                <Phone className="h-4 w-4 text-gray-400" /> {detail.mobileNumber}
              </p>
              <p className="flex items-center gap-2 text-gray-600">
                <Mail className="h-4 w-4 text-gray-400" /> {detail.email || 'No email'}
              </p>
              <p className="flex items-start gap-2 text-gray-600 sm:col-span-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                {detail.address}, {detail.city}, {detail.state} — {detail.pinCode}
              </p>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-charcoal">Vehicles</h3>
              <div className="space-y-2">
                {data.vehicles.filter((v) => v.customerId === detail.id).length === 0 && (
                  <p className="text-sm text-gray-500">No vehicles linked yet.</p>
                )}
                {data.vehicles
                  .filter((v) => v.customerId === detail.id)
                  .map((vehicle) => (
                    <div key={vehicle.id} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
                      <p className="font-medium text-charcoal">
                        {vehicle.manufacturer} {vehicle.model}
                      </p>
                      <p className="text-xs text-gray-500">
                        {vehicle.registrationNumber} · {vehicle.category} · {vehicle.odometer.toLocaleString()} km
                      </p>
                    </div>
                  ))}
              </div>
            </div>
            {detail.notes && (
              <div>
                <h3 className="mb-1 text-sm font-semibold text-charcoal">Notes</h3>
                <p className="text-sm text-gray-600">{detail.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete customer?"
        message={`This will permanently remove ${deleteTarget?.name ?? 'this customer'} and their vehicles, job cards, quotations, invoices and payments.`}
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
