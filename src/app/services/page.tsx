'use client'

import { useMemo, useState } from 'react'
import { Clock, Pencil, Plus, Search, Trash2, Wrench } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog, Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { createId, currency } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Service, VehicleCategory } from '@/lib/types'
import { vehicleCategoryLabel } from '@/lib/status'

const emptyForm = {
  name: '',
  category: 'General',
  vehicleType: 'car' as VehicleCategory,
  labourRate: '',
  estimatedDuration: '60',
  description: '',
}

export default function ServicesPage() {
  const { data, upsert, remove } = useStore()
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Service | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteTarget, setDeleteTarget] = useState<Service | null>(null)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return data.services
    return data.services.filter((s) =>
      [s.name, s.category, s.description].join(' ').toLowerCase().includes(term)
    )
  }, [data.services, search])

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (service: Service) => {
    setEditing(service)
    setForm({
      name: service.name,
      category: service.category,
      vehicleType: service.vehicleType,
      labourRate: String(service.labourRate),
      estimatedDuration: String(service.estimatedDuration),
      description: service.description ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const save = () => {
    const nextErrors: Record<string, string> = {}
    if (!form.name.trim()) nextErrors.name = 'Service name is required'
    if (!form.labourRate || Number(form.labourRate) < 0) nextErrors.labourRate = 'Enter a valid rate'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const record: Service = {
      id: editing?.id ?? createId('s-'),
      name: form.name.trim(),
      category: form.category.trim() || 'General',
      vehicleType: form.vehicleType,
      labourRate: Number(form.labourRate),
      estimatedDuration: Number(form.estimatedDuration) || 30,
      description: form.description.trim() || undefined,
      isActive: editing?.isActive ?? true,
    }
    upsert('services', record)
    setModalOpen(false)
  }

  return (
    <div>
      <PageHeader
        title="Services & Labour"
        subtitle="Standard labour operations and rates used in job cards and invoices."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add service
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search services…"
            className="pl-9"
          />
        </div>
        <p className="text-sm text-gray-500">{filtered.length} services</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((service) => (
          <div key={service.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-charcoal">{service.name}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge tone="blue">{vehicleCategoryLabel[service.vehicleType]}</Badge>
                  <Badge tone="gray">{service.category}</Badge>
                  {!service.isActive && <Badge tone="red">Inactive</Badge>}
                </div>
              </div>
              <p className="text-right text-lg font-bold text-charcoal">{currency(service.labourRate)}</p>
            </div>
            {service.description && <p className="mt-3 text-sm text-gray-500">{service.description}</p>}
            <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
              <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                <Clock className="h-3.5 w-3.5" /> {service.estimatedDuration} min
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(service)}
                  className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-primary"
                  title="Edit"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(service)}
                  className="rounded-md p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500 sm:col-span-2 xl:col-span-3">
            <Wrench className="mx-auto mb-2 h-6 w-6 text-gray-300" />
            No services found.
          </div>
        )}
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-charcoal">Labour rate card</h2>
        </div>
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <th className="px-5 py-2 font-medium">Service</th>
              <th className="px-5 py-2 font-medium">Category</th>
              <th className="px-5 py-2 font-medium">Vehicle</th>
              <th className="px-5 py-2 text-right font-medium">Duration</th>
              <th className="px-5 py-2 text-right font-medium">Rate</th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((service) => (
              <TableRow key={service.id} className="border-t border-gray-100">
                <TableCell className="px-5 py-2 font-medium text-charcoal">{service.name}</TableCell>
                <TableCell className="px-5 py-2 text-gray-600">{service.category}</TableCell>
                <TableCell className="px-5 py-2 text-gray-600">{vehicleCategoryLabel[service.vehicleType]}</TableCell>
                <TableCell className="px-5 py-2 text-right text-gray-600">{service.estimatedDuration} min</TableCell>
                <TableCell className="px-5 py-2 text-right font-medium text-charcoal">{currency(service.labourRate)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit service' : 'Add service'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save}>{editing ? 'Save changes' : 'Add service'}</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Service name" error={errors.name} required>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Periodic Service — Car" />
            </Field>
          </div>
          <Field label="Category">
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option>General</option>
              <option>Labour</option>
              <option>Diagnostics</option>
              <option>Bodywork</option>
              <option>Detailing</option>
            </select>
          </Field>
          <Field label="Vehicle type">
            <select
              value={form.vehicleType}
              onChange={(e) => setForm({ ...form, vehicleType: e.target.value as VehicleCategory })}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="car">Car</option>
              <option value="bike">Bike</option>
              <option value="scooter">Scooter</option>
            </select>
          </Field>
          <Field label="Labour rate (₹)" error={errors.labourRate} required>
            <Input type="number" value={form.labourRate} onChange={(e) => setForm({ ...form, labourRate: e.target.value })} />
          </Field>
          <Field label="Estimated duration (min)">
            <Input type="number" value={form.estimatedDuration} onChange={(e) => setForm({ ...form, estimatedDuration: e.target.value })} />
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
          if (deleteTarget) remove('services', deleteTarget.id)
        }}
        title="Delete service?"
        message={`${deleteTarget?.name ?? 'This service'} will be removed from the rate card.`}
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
