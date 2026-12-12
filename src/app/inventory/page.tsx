'use client'

import { useMemo, useState } from 'react'
import { AlertTriangle, Boxes, Package, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { PageHeader, StatCard } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog, Modal } from '@/components/ui/modal'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { createId, currency, isLowStock, number } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Product, VehicleCategory } from '@/lib/types'
import { vehicleCategoryLabel } from '@/lib/status'

const emptyForm = {
  name: '',
  sku: '',
  partNumber: '',
  brand: '',
  category: 'Spare Parts',
  description: '',
  sellingPrice: '',
  purchasePrice: '',
  mrp: '',
  taxRate: '18',
  availableStock: '0',
  minimumStock: '5',
  unit: 'pcs',
  vehicleType: 'car' as VehicleCategory,
  compatibleModel: '',
  image: '',
}

export default function InventoryPage() {
  const { data, upsert, remove } = useStore()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'low' | 'archived'>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null)
  const [stockTarget, setStockTarget] = useState<Product | null>(null)
  const [stockQty, setStockQty] = useState('1')
  const [stockMode, setStockMode] = useState<'receive' | 'adjust'>('receive')

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return data.products.filter((p) => {
      if (filter === 'low' && !isLowStock(p)) return false
      if (filter === 'archived' && p.isActive) return false
      if (filter === 'all' && !p.isActive) return false
      if (!term) return true
      return [p.name, p.sku, p.partNumber, p.brand, p.category, p.compatibleModel]
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [data.products, search, filter])

  const stockValue = data.products.reduce((sum, p) => sum + p.availableStock * p.purchasePrice, 0)
  const lowCount = data.products.filter((p) => p.isActive && isLowStock(p)).length

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (product: Product) => {
    setEditing(product)
    setForm({
      name: product.name,
      sku: product.sku,
      partNumber: product.partNumber,
      brand: product.brand,
      category: product.category,
      description: product.description ?? '',
      sellingPrice: String(product.sellingPrice),
      purchasePrice: String(product.purchasePrice),
      mrp: product.mrp ? String(product.mrp) : '',
      taxRate: String(product.taxRate),
      availableStock: String(product.availableStock),
      minimumStock: String(product.minimumStock),
      unit: product.unit,
      vehicleType: product.vehicleType,
      compatibleModel: product.compatibleModel ?? '',
      image: product.image ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const save = () => {
    const nextErrors: Record<string, string> = {}
    if (!form.name.trim()) nextErrors.name = 'Product name is required'
    if (!form.sku.trim()) nextErrors.sku = 'SKU is required'
    const dupSku = data.products.find(
      (p) => p.sku.toLowerCase() === form.sku.trim().toLowerCase() && p.id !== editing?.id
    )
    if (dupSku) nextErrors.sku = 'SKU must be unique'
    if (!form.sellingPrice || Number(form.sellingPrice) < 0) nextErrors.sellingPrice = 'Enter a valid price'
    if (!form.purchasePrice || Number(form.purchasePrice) < 0) nextErrors.purchasePrice = 'Enter a valid cost'
    if (!form.availableStock || Number(form.availableStock) < 0) nextErrors.availableStock = 'Enter stock quantity'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const record: Product = {
      id: editing?.id ?? createId('p-'),
      name: form.name.trim(),
      sku: form.sku.trim().toUpperCase(),
      partNumber: form.partNumber.trim() || form.sku.trim().toUpperCase(),
      brand: form.brand.trim() || 'Generic',
      category: form.category.trim() || 'Spare Parts',
      description: form.description.trim() || undefined,
      sellingPrice: Number(form.sellingPrice),
      purchasePrice: Number(form.purchasePrice),
      mrp: Number(form.mrp) > 0 ? Number(form.mrp) : 0,
      rating: editing?.rating,
      ratingCount: editing?.ratingCount,
      image: form.image.trim() || '',
      taxRate: Number(form.taxRate) || 0,
      availableStock: Number(form.availableStock),
      minimumStock: Number(form.minimumStock) || 0,
      unit: form.unit.trim() || 'pcs',
      vehicleType: form.vehicleType,
      compatibleModel: form.compatibleModel.trim() || undefined,
      isActive: editing?.isActive ?? true,
    }
    upsert('products', record)
    setModalOpen(false)
  }

  const applyStock = () => {
    if (!stockTarget) return
    const qty = Number(stockQty)
    if (!Number.isFinite(qty) || qty <= 0) return
    const next: Product =
      stockMode === 'receive'
        ? { ...stockTarget, availableStock: stockTarget.availableStock + qty }
        : { ...stockTarget, availableStock: qty }
    upsert('products', next)
    setStockTarget(null)
  }

  return (
    <div>
      <PageHeader
        title="Inventory"
        subtitle="Spare parts, lubricants and accessories with live stock levels."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add product
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Products tracked" value={data.products.length} hint={`${data.products.filter((p) => p.isActive).length} active`} />
        <StatCard label="Stock value (cost)" value={currency(stockValue)} hint="Current on-hand valuation" />
        <StatCard
          label="Low stock items"
          value={lowCount}
          hint="At or below minimum level"
          tone={lowCount > 0 ? 'danger' : 'positive'}
        />
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product, SKU, brand…"
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            {([
              ['all', 'Active'],
              ['low', 'Low stock'],
              ['archived', 'Archived'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={[
                  'rounded-lg px-3 py-2 text-sm font-medium transition',
                  filter === value
                    ? 'bg-primary text-white'
                    : 'border border-gray-300 bg-white text-gray-600 hover:bg-gray-50',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-gray-500">{filtered.length} items</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <th className="px-5 py-3 font-medium">Product</th>
              <th className="px-5 py-3 font-medium">SKU / Part</th>
              <th className="px-5 py-3 font-medium">Vehicle</th>
              <th className="px-5 py-3 text-right font-medium">Selling</th>
              <th className="px-5 py-3 text-right font-medium">Stock</th>
              <th className="px-5 py-3 text-right font-medium">Actions</th>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow>
                <TableCell className="px-5 py-10 text-center text-gray-500">
                  <Package className="mx-auto mb-2 h-6 w-6 text-gray-300" />
                  No products match this filter.
                </TableCell>
              </TableRow>
            )}
            {filtered.map((product) => (
              <TableRow key={product.id} className="border-t border-gray-100 hover:bg-gray-50">
                <TableCell className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
                      {product.image ? (
                        // eslint-disable-next-line @next/next/no-img-element -- local SVG artwork
                        <img src={product.image} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Package className="h-4 w-4 text-gray-400" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-charcoal">{product.name}</p>
                      <p className="text-xs text-gray-500">
                        {product.brand} · {product.category} · GST {product.taxRate}%
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="px-5 py-3">
                  <p className="font-mono text-xs text-gray-700">{product.sku}</p>
                  <p className="text-xs text-gray-500">{product.partNumber}</p>
                </TableCell>
                <TableCell className="px-5 py-3">
                  <Badge tone="blue">{vehicleCategoryLabel[product.vehicleType]}</Badge>
                  <p className="mt-1 text-xs text-gray-500">{product.compatibleModel || 'Universal'}</p>
                </TableCell>
                <TableCell className="px-5 py-3 text-right font-medium text-charcoal">
                  {currency(product.sellingPrice)}
                </TableCell>
                <TableCell className="px-5 py-3 text-right">
                  <span className={product.availableStock <= product.minimumStock ? 'font-semibold text-red-600' : 'text-gray-700'}>
                    {number(product.availableStock)} {product.unit}
                  </span>
                  <p className="text-xs text-gray-400">min {number(product.minimumStock)}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setStockTarget(product)
                      setStockQty(String(product.availableStock))
                      setStockMode('receive')
                    }}
                    className="mt-1 text-xs font-medium text-primary hover:underline"
                  >
                    Adjust stock
                  </button>
                </TableCell>
                <TableCell className="px-5 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(product)}
                      className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-primary"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {product.isActive ? (
                      <button
                        type="button"
                        onClick={() =>
                          upsert('products', { ...product, isActive: false })
                        }
                        className="rounded-md p-2 text-gray-500 hover:bg-amber-50 hover:text-amber-600"
                        title="Archive"
                      >
                        <Boxes className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          upsert('products', { ...product, isActive: true })
                        }
                        className="rounded-md p-2 text-gray-500 hover:bg-emerald-50 hover:text-emerald-600"
                        title="Restore"
                      >
                        <Boxes className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(product)}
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

      {lowCount > 0 && (
        <div className="mt-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {lowCount} product{lowCount === 1 ? '' : 's'} at or below the reorder level. Create a purchase order or
            receive stock to replenish.
          </p>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit product' : 'Add product'}
        width="max-w-3xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save}>{editing ? 'Save changes' : 'Add product'}</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Product name" error={errors.name} required>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Engine Oil 5W-30" />
            </Field>
          </div>
          <Field label="SKU" error={errors.sku} required>
            <Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })} placeholder="OIL-5W30-4L" />
          </Field>
          <Field label="Part number">
            <Input value={form.partNumber} onChange={(e) => setForm({ ...form, partNumber: e.target.value })} placeholder="SP-OIL-530" />
          </Field>
          <Field label="Brand">
            <Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder="Castrol" />
          </Field>
          <Field label="Category">
            <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Lubricants" />
          </Field>
          <Field label="Selling price (₹)" error={errors.sellingPrice} required>
            <Input type="number" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} />
          </Field>
          <Field label="Purchase price (₹)" error={errors.purchasePrice} required>
            <Input type="number" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} />
          </Field>
          <Field label="MRP (₹)" error={errors.mrp}>
            <Input
              type="number"
              value={form.mrp}
              onChange={(e) => setForm({ ...form, mrp: e.target.value })}
              placeholder="Optional — shows a strike-through in the store"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Photo URL">
              <Input
                value={form.image}
                onChange={(e) => setForm({ ...form, image: e.target.value })}
                placeholder="/parts/engine-oil.svg or https://…"
              />
            </Field>
            <p className="mt-1 text-xs text-gray-400">
              Shown on the Spare Parts Store card, detail sheet and cart. Leave blank to use the category artwork.
            </p>
          </div>
          <Field label="GST rate (%)">
            <select
              value={form.taxRate}
              onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="0">0%</option>
              <option value="5">5%</option>
              <option value="12">12%</option>
              <option value="18">18%</option>
              <option value="28">28%</option>
            </select>
          </Field>
          <Field label="Unit">
            <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="pcs" />
          </Field>
          <Field label="Available stock" error={errors.availableStock} required>
            <Input type="number" value={form.availableStock} onChange={(e) => setForm({ ...form, availableStock: e.target.value })} />
          </Field>
          <Field label="Minimum stock">
            <Input type="number" value={form.minimumStock} onChange={(e) => setForm({ ...form, minimumStock: e.target.value })} />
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
          <Field label="Compatible model">
            <Input value={form.compatibleModel} onChange={(e) => setForm({ ...form, compatibleModel: e.target.value })} placeholder="Creta, Baleno" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description">
              <Input rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!stockTarget}
        onClose={() => setStockTarget(null)}
        title="Adjust stock"
        description={stockTarget ? `${stockTarget.name} · current ${number(stockTarget.availableStock)} ${stockTarget.unit}` : ''}
        width="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setStockTarget(null)}>
              Cancel
            </Button>
            <Button onClick={applyStock}>Update stock</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStockMode('receive')}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${stockMode === 'receive' ? 'bg-primary text-white' : 'border border-gray-300 text-gray-600'}`}
            >
              Receive stock
            </button>
            <button
              type="button"
              onClick={() => setStockMode('adjust')}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${stockMode === 'adjust' ? 'bg-primary text-white' : 'border border-gray-300 text-gray-600'}`}
            >
              Set exact quantity
            </button>
          </div>
          <Field label={stockMode === 'receive' ? 'Quantity to add' : 'New stock quantity'} required>
            <Input type="number" value={stockQty} onChange={(e) => setStockQty(e.target.value)} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) remove('products', deleteTarget.id)
        }}
        title="Delete product?"
        message={`${deleteTarget?.name ?? 'This product'} will be removed from the catalogue. Consider archiving instead to keep history.`}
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
