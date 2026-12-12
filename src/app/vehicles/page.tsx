'use client'

import { useMemo, useState } from 'react'
import { Car, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog, Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { createId, date, number } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Vehicle, VehicleCategory } from '@/lib/types'
import { vehicleCategoryLabel } from '@/lib/status'

const emptyForm = {
  customerId: '',
  category: 'car' as VehicleCategory,
  manufacturer: '',
  model: '',
  variant: '',
  registrationNumber: '',
  fuelType: 'Petrol',
  year: new Date().getFullYear(),
  odometer: '',
  chassisNumber: '',
  engineNumber: '',
  insuranceExpiry: '',
  notes: '',
}

export default function VehiclesPage() {
  const { data, upsert, remove } = useStore()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<'all' | VehicleCategory>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Vehicle | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteTarget, setDeleteTarget] = useState<Vehicle | null>(null)

  const customerName = (id: string) => data.customers.find((c) => c.id === id)?.name ?? 'Unknown'

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return data.vehicles.filter((v) => {
      if (category !== 'all' && v.category !== category) return false
      if (!term) return true
      return [v.registrationNumber, v.manufacturer, v.model, customerName(v.customerId)]
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [data.vehicles, data.customers, search, category])

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, customerId: data.customers[0]?.id ?? '' })
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (vehicle: Vehicle) => {
    setEditing(vehicle)
    setForm({
      customerId: vehicle.customerId,
      category: vehicle.category,
      manufacturer: vehicle.manufacturer,
      model: vehicle.model,
      variant: vehicle.variant ?? '',
      registrationNumber: vehicle.registrationNumber,
      fuelType: vehicle.fuelType ?? 'Petrol',
      year: vehicle.year ?? new Date().getFullYear(),
      odometer: String(vehicle.odometer),
      chassisNumber: vehicle.chassisNumber ?? '',
      engineNumber: vehicle.engineNumber ?? '',
      insuranceExpiry: vehicle.insuranceExpiry ?? '',
      notes: vehicle.notes ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const save = () => {
    const nextErrors: Record<string, string> = {}
    if (!form.customerId) nextErrors.customerId = 'Select a customer'
    if (!form.manufacturer.trim()) nextErrors.manufacturer = 'Manufacturer is required'
    if (!form.model.trim()) nextErrors.model = 'Model is required'
    if (!form.registrationNumber.trim()) nextErrors.registrationNumber = 'Registration number is required'
    if (!form.odometer || Number(form.odometer) < 0) nextErrors.odometer = 'Enter a valid odometer reading'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const record: Vehicle = {
      id: editing?.id ?? createId('v-'),
      customerId: form.customerId,
      category: form.category,
      manufacturer: form.manufacturer.trim(),
      model: form.model.trim(),
      variant: form.variant.trim() || undefined,
      registrationNumber: form.registrationNumber.trim().toUpperCase(),
      fuelType: form.fuelType || undefined,
      year: form.year || undefined,
      odometer: Number(form.odometer),
      chassisNumber: form.chassisNumber.trim() || undefined,
      engineNumber: form.engineNumber.trim() || undefined,
      insuranceExpiry: form.insuranceExpiry || undefined,
      notes: form.notes.trim() || undefined,
    }
    upsert('vehicles', record)
    setModalOpen(false)
  }

  const insuranceTone = (value?: string) => {
    if (!value) return 'gray' as const
    // Display-only relative badge; recomputing on each render is intentional.
    // eslint-disable-next-line react-hooks/purity
    const days = Math.ceil((+new Date(value) - Date.now()) / (1000 * 60 * 60 * 24))
    if (days < 0) return 'red' as const
    if (days <= 30) return 'amber' as const
    return 'green' as const
  }

  return (
    <div>
      <PageHeader
        title="Vehicles"
        subtitle="Vehicle register linked to customers, job cards and service history."
        actions={
          <Button onClick={openCreate} disabled={data.customers.length === 0}>
            <Plus className="mr-2 h-4 w-4" /> Add vehicle
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search registration, model, customer…"
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            {(['all', 'car', 'bike', 'scooter'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setCategory(value)}
                className={[
                  'rounded-lg px-3 py-2 text-sm font-medium capitalize transition',
                  category === value
                    ? 'bg-primary text-white'
                    : 'border border-gray-300 bg-white text-gray-600 hover:bg-gray-50',
                ].join(' ')}
              >
                {value === 'all' ? 'All' : vehicleCategoryLabel[value]}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-gray-500">{filtered.length} vehicles</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <th className="px-5 py-3 font-medium">Vehicle</th>
              <th className="px-5 py-3 font-medium">Registration</th>
              <th className="px-5 py-3 font-medium">Customer</th>
              <th className="px-5 py-3 font-medium">Odometer</th>
              <th className="px-5 py-3 font-medium">Insurance</th>
              <th className="px-5 py-3 text-right font-medium">Actions</th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell className="px-5 py-10 text-center text-gray-500">
                  <Car className="mx-auto mb-2 h-6 w-6 text-gray-300" />
                  No vehicles found.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((vehicle) => (
              <TableRow key={vehicle.id} className="border-t border-gray-100 hover:bg-gray-50">
                <TableCell className="px-5 py-3">
                  <p className="font-medium text-charcoal">
                    {vehicle.manufacturer} {vehicle.model}
                  </p>
                  <p className="text-xs text-gray-500">
                    {vehicle.variant || 'Standard'} · {vehicle.year || '—'} · {vehicle.fuelType || '—'}
                  </p>
                </TableCell>
                <TableCell className="px-5 py-3">
                  <span className="rounded bg-gray-100 px-2 py-1 font-mono text-xs font-medium text-gray-700">
                    {vehicle.registrationNumber}
                  </span>
                  <p className="mt-1 text-xs capitalize text-gray-500">{vehicleCategoryLabel[vehicle.category]}</p>
                </TableCell>
                <TableCell className="px-5 py-3 text-gray-600">{customerName(vehicle.customerId)}</TableCell>
                <TableCell className="px-5 py-3 text-gray-600">{number(vehicle.odometer, 0)} km</TableCell>
                <TableCell className="px-5 py-3">
                  <Badge tone={insuranceTone(vehicle.insuranceExpiry)}>
                    {vehicle.insuranceExpiry ? date(vehicle.insuranceExpiry) : 'Not recorded'}
                  </Badge>
                </TableCell>
                <TableCell className="px-5 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(vehicle)}
                      className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-primary"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(vehicle)}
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
        title={editing ? 'Edit vehicle' : 'Add vehicle'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save}>{editing ? 'Save changes' : 'Add vehicle'}</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Customer" error={errors.customerId} required>
              <select
                value={form.customerId}
                onChange={(e) => setForm({ ...form, customerId: e.target.value })}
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
          </div>
          <Field label="Category" required>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as VehicleCategory })}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="car">Car</option>
              <option value="bike">Bike</option>
              <option value="scooter">Scooter</option>
            </select>
          </Field>
          <Field label="Fuel type">
            <select
              value={form.fuelType}
              onChange={(e) => setForm({ ...form, fuelType: e.target.value })}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option>Petrol</option>
              <option>Diesel</option>
              <option>CNG</option>
              <option>Electric</option>
              <option>Hybrid</option>
            </select>
          </Field>
          <Field label="Manufacturer" error={errors.manufacturer} required>
            <Input value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} placeholder="Hyundai" />
          </Field>
          <Field label="Model" error={errors.model} required>
            <Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="Creta" />
          </Field>
          <Field label="Variant">
            <Input value={form.variant} onChange={(e) => setForm({ ...form, variant: e.target.value })} placeholder="SX 1.5 Petrol" />
          </Field>
          <Field label="Registration number" error={errors.registrationNumber} required>
            <Input
              value={form.registrationNumber}
              onChange={(e) => setForm({ ...form, registrationNumber: e.target.value.toUpperCase() })}
              placeholder="MH 02 AB 1234"
            />
          </Field>
          <Field label="Year">
            <Input
              type="number"
              value={String(form.year)}
              onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
            />
          </Field>
          <Field label="Odometer (km)" error={errors.odometer} required>
            <Input
              type="number"
              value={form.odometer}
              onChange={(e) => setForm({ ...form, odometer: e.target.value })}
              placeholder="38200"
            />
          </Field>
          <Field label="Insurance expiry">
            <Input
              type="date"
              value={form.insuranceExpiry}
              onChange={(e) => setForm({ ...form, insuranceExpiry: e.target.value })}
            />
          </Field>
          <Field label="Chassis number">
            <Input value={form.chassisNumber} onChange={(e) => setForm({ ...form, chassisNumber: e.target.value })} />
          </Field>
          <Field label="Engine number">
            <Input value={form.engineNumber} onChange={(e) => setForm({ ...form, engineNumber: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Notes">
              <Input rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) remove('vehicles', deleteTarget.id)
        }}
        title="Delete vehicle?"
        message={`This will remove ${deleteTarget?.registrationNumber ?? 'the vehicle'} from the register. Existing job cards will keep their history.`}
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
