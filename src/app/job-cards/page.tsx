'use client'

import { useMemo, useState } from 'react'
import { ClipboardList, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog, Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { LineItemsEditor } from '@/components/line-items-editor'
import { createId, currency, date, documentTotals, titleCase } from '@/lib/format'
import { useStore } from '@/lib/store'
import { jobStatusTone } from '@/lib/status'
import type { JobCard, JobCardStatus, LineItem } from '@/lib/types'

const statuses: JobCardStatus[] = [
  'RECEIVED',
  'INSPECTION_PENDING',
  'ESTIMATE_PREPARED',
  'AWAITING_APPROVAL',
  'APPROVED',
  'REPAIR_IN_PROGRESS',
  'ON_HOLD',
  'COMPLETED',
  'READY_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]

interface FormState {
  customerId: string
  vehicleId: string
  odometerIn: string
  odometerOut: string
  customerComplaints: string
  inspectionFindings: string
  status: JobCardStatus
  estimatedCompletionDate: string
  assignedMechanicId: string
  notesInternal: string
  notesCustomer: string
  items: LineItem[]
}

const emptyForm: FormState = {
  customerId: '',
  vehicleId: '',
  odometerIn: '',
  odometerOut: '',
  customerComplaints: '',
  inspectionFindings: '',
  status: 'RECEIVED',
  estimatedCompletionDate: '',
  assignedMechanicId: '',
  notesInternal: '',
  notesCustomer: '',
  items: [],
}

export default function JobCardsPage() {
  const { data, upsert, remove, nextNumber } = useStore()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'closed'>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<JobCard | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteTarget, setDeleteTarget] = useState<JobCard | null>(null)

  const customerName = (id: string) => data.customers.find((c) => c.id === id)?.name ?? '—'
  const vehicleLabel = (id: string) => {
    const vehicle = data.vehicles.find((v) => v.id === id)
    return vehicle ? `${vehicle.registrationNumber} · ${vehicle.manufacturer} ${vehicle.model}` : '—'
  }
  const mechanicName = (id?: string) => data.users.find((u) => u.id === id)?.name ?? 'Unassigned'

  const activeStatuses: JobCardStatus[] = statuses.filter(
    (s) => !['DELIVERED', 'CANCELLED'].includes(s)
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return [...data.jobCards]
      .filter((job) => {
        if (statusFilter === 'active' && !activeStatuses.includes(job.status)) return false
        if (statusFilter === 'closed' && activeStatuses.includes(job.status)) return false
        if (!term) return true
        return [job.number, customerName(job.customerId), vehicleLabel(job.vehicleId), job.status]
          .join(' ')
          .toLowerCase()
          .includes(term)
      })
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  }, [data.jobCards, data.customers, data.vehicles, search, statusFilter])

  const activeCount = data.jobCards.filter((j) => activeStatuses.includes(j.status)).length
  const readyCount = data.jobCards.filter((j) => j.status === 'READY_FOR_DELIVERY').length
  const estimateValue = data.jobCards
    .filter((j) => activeStatuses.includes(j.status))
    .reduce((sum, j) => sum + documentTotals(j.items).total, 0)

  const openCreate = () => {
    setEditing(null)
    setForm({
      ...emptyForm,
      customerId: data.customers[0]?.id ?? '',
      vehicleId: data.vehicles.find((v) => v.customerId === data.customers[0]?.id)?.id ?? '',
      assignedMechanicId: data.users.find((u) => u.role === 'MECHANIC')?.id ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (job: JobCard) => {
    setEditing(job)
    setForm({
      customerId: job.customerId,
      vehicleId: job.vehicleId,
      odometerIn: String(job.odometerIn),
      odometerOut: job.odometerOut ? String(job.odometerOut) : '',
      customerComplaints: job.customerComplaints ?? '',
      inspectionFindings: job.inspectionFindings ?? '',
      status: job.status,
      estimatedCompletionDate: job.estimatedCompletionDate ?? '',
      assignedMechanicId: job.assignedMechanicId ?? '',
      notesInternal: job.notesInternal ?? '',
      notesCustomer: job.notesCustomer ?? '',
      items: job.items,
    })
    setErrors({})
    setModalOpen(true)
  }

  const changeCustomer = (customerId: string) => {
    const vehicle = data.vehicles.find((v) => v.customerId === customerId)
    setForm({ ...form, customerId, vehicleId: vehicle?.id ?? '' })
  }

  const save = () => {
    const nextErrors: Record<string, string> = {}
    if (!form.customerId) nextErrors.customerId = 'Select a customer'
    if (!form.vehicleId) nextErrors.vehicleId = 'Select a vehicle'
    if (!form.odometerIn || Number(form.odometerIn) < 0) nextErrors.odometerIn = 'Enter odometer reading'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const record: JobCard = {
      id: editing?.id ?? createId('jc-'),
      number: editing?.number ?? nextNumber('job'),
      customerId: form.customerId,
      vehicleId: form.vehicleId,
      odometerIn: Number(form.odometerIn),
      odometerOut: form.odometerOut ? Number(form.odometerOut) : undefined,
      customerComplaints: form.customerComplaints.trim() || undefined,
      inspectionFindings: form.inspectionFindings.trim() || undefined,
      status: form.status,
      estimatedCompletionDate: form.estimatedCompletionDate || undefined,
      assignedMechanicId: form.assignedMechanicId || undefined,
      notesInternal: form.notesInternal.trim() || undefined,
      notesCustomer: form.notesCustomer.trim() || undefined,
      items: form.items,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    }
    upsert('jobCards', record)

    if (record.odometerOut) {
      const vehicle = data.vehicles.find((v) => v.id === record.vehicleId)
      if (vehicle && record.odometerOut > vehicle.odometer) {
        upsert('vehicles', { ...vehicle, odometer: record.odometerOut })
      }
    }
    setModalOpen(false)
  }

  const quickStatus = (job: JobCard, status: JobCardStatus) => {
    upsert('jobCards', { ...job, status })
  }

  const total = (job: JobCard) => documentTotals(job.items).total

  return (
    <div>
      <PageHeader
        title="Job Cards"
        subtitle="Track every vehicle from reception to delivery."
        actions={
          <Button onClick={openCreate} disabled={data.customers.length === 0 || data.vehicles.length === 0}>
            <Plus className="mr-2 h-4 w-4" /> New job card
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Active job cards" value={activeCount} hint="In the workshop right now" />
        <StatCard label="Ready for delivery" value={readyCount} hint="Completed and awaiting pickup" tone={readyCount > 0 ? 'warning' : 'positive'} />
        <StatCard label="Active estimate value" value={currency(estimateValue)} hint="Parts + labour on open jobs" />
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search job no, customer, vehicle…" className="pl-9" />
          </div>
          <div className="flex gap-2">
            {([
              ['all', 'All'],
              ['active', 'Active'],
              ['closed', 'Closed'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setStatusFilter(value)}
                className={[
                  'rounded-lg px-3 py-2 text-sm font-medium transition',
                  statusFilter === value ? 'bg-primary text-white' : 'border border-gray-300 bg-white text-gray-600 hover:bg-gray-50',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-gray-500">{filtered.length} job cards</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <th className="px-4 py-3 font-medium">Job</th>
              <th className="px-4 py-3 font-medium">Customer / Vehicle</th>
              <th className="px-4 py-3 font-medium">Mechanic</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Estimate</th>
              <th className="px-4 py-3 font-medium">Created</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell className="px-5 py-10 text-center text-gray-500">
                  <ClipboardList className="mx-auto mb-2 h-6 w-6 text-gray-300" />
                  No job cards match this filter.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((job) => (
              <TableRow key={job.id} className="border-t border-gray-100 hover:bg-gray-50">
                <TableCell className="px-4 py-3">
                  <button type="button" onClick={() => openEdit(job)} className="text-left">
                    <p className="font-medium text-charcoal hover:text-primary">{job.number}</p>
                    <p className="max-w-[180px] truncate text-xs text-gray-500">{job.customerComplaints || 'No complaints recorded'}</p>
                  </button>
                </TableCell>
                <TableCell className="px-4 py-3">
                  <p className="text-gray-700">{customerName(job.customerId)}</p>
                  <p className="text-xs text-gray-500">{vehicleLabel(job.vehicleId)}</p>
                </TableCell>
                <TableCell className="px-4 py-3 text-gray-600">{mechanicName(job.assignedMechanicId)}</TableCell>
                <TableCell className="px-4 py-3">
                  <select
                    value={job.status}
                    onChange={(e) => quickStatus(job, e.target.value as JobCardStatus)}
                    className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs"
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {titleCase(status)}
                      </option>
                    ))}
                  </select>
                  <div className="mt-1">
                    <Badge tone={jobStatusTone[job.status]}>{titleCase(job.status)}</Badge>
                  </div>
                </TableCell>
                <TableCell className="px-4 py-3 text-right font-medium text-charcoal">{currency(total(job))}</TableCell>
                <TableCell className="px-4 py-3 text-gray-500">{date(job.createdAt)}</TableCell>
                <TableCell className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(job)}
                      className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-primary"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(job)}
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
        title={editing ? `Edit ${editing.number}` : 'New job card'}
        width="max-w-4xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save}>{editing ? 'Save job card' : 'Create job card'}</Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Customer" error={errors.customerId} required>
              <select
                value={form.customerId}
                onChange={(e) => changeCustomer(e.target.value)}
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
            <Field label="Vehicle" error={errors.vehicleId} required>
              <select
                value={form.vehicleId}
                onChange={(e) => setForm({ ...form, vehicleId: e.target.value })}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">Select vehicle</option>
                {data.vehicles
                  .filter((v) => v.customerId === form.customerId)
                  .map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.registrationNumber} — {vehicle.manufacturer} {vehicle.model}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Odometer in (km)" error={errors.odometerIn} required>
              <Input type="number" value={form.odometerIn} onChange={(e) => setForm({ ...form, odometerIn: e.target.value })} />
            </Field>
            <Field label="Odometer out (km)">
              <Input type="number" value={form.odometerOut} onChange={(e) => setForm({ ...form, odometerOut: e.target.value })} />
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as JobCardStatus })}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {titleCase(status)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Assigned mechanic">
              <select
                value={form.assignedMechanicId}
                onChange={(e) => setForm({ ...form, assignedMechanicId: e.target.value })}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">Unassigned</option>
                {data.users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} — {titleCase(user.role)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Estimated completion">
              <Input type="date" value={form.estimatedCompletionDate} onChange={(e) => setForm({ ...form, estimatedCompletionDate: e.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Customer complaints">
                <Input rows={2} value={form.customerComplaints} onChange={(e) => setForm({ ...form, customerComplaints: e.target.value })} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Inspection findings">
                <Input rows={2} value={form.inspectionFindings} onChange={(e) => setForm({ ...form, inspectionFindings: e.target.value })} />
              </Field>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-charcoal">Parts & labour</h3>
            <LineItemsEditor items={form.items} onChange={(items) => setForm({ ...form, items })} products={data.products} services={data.services} />
            <p className="mt-2 text-right text-sm text-gray-600">
              Estimate total:{' '}
              <span className="font-semibold text-charcoal">{currency(documentTotals(form.items).total)}</span>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Internal notes">
              <Input rows={2} value={form.notesInternal} onChange={(e) => setForm({ ...form, notesInternal: e.target.value })} />
            </Field>
            <Field label="Customer notes">
              <Input rows={2} value={form.notesCustomer} onChange={(e) => setForm({ ...form, notesCustomer: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) remove('jobCards', deleteTarget.id)
        }}
        title="Delete job card?"
        message={`${deleteTarget?.number ?? 'This job card'} will be permanently deleted.`}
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
