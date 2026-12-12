'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Eye, Package, Search, Wrench, X } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { addDays, createId, currency, today } from '@/lib/format'
import { useStore } from '@/lib/store'
import { vehicleCategoryLabel } from '@/lib/status'
import type { Product, VehicleCategory } from '@/lib/types'

export default function CustomerPresentationPage() {
  const { data, upsert, nextNumber } = useStore()
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<'all' | VehicleCategory>('all')
  const [selected, setSelected] = useState<Product | null>(null)
  const [quoteOpen, setQuoteOpen] = useState(false)
  const [quoteCustomerId, setQuoteCustomerId] = useState('')

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return data.products.filter((p) => {
      if (!p.isActive) return false
      if (category !== 'all' && p.vehicleType !== category) return false
      if (!term) return true
      return [p.name, p.brand, p.category, p.compatibleModel, p.description]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [data.products, search, category])

  const openQuote = (product: Product) => {
    setSelected(product)
    setQuoteCustomerId(data.customers[0]?.id ?? '')
    setQuoteOpen(true)
  }

  const createQuotation = () => {
    if (!selected || !quoteCustomerId) return
    const customer = data.customers.find((c) => c.id === quoteCustomerId)
    const vehicle = data.vehicles.find((v) => v.customerId === quoteCustomerId)
    upsert('quotations', {
      id: createId('q-'),
      number: nextNumber('quote'),
      customerId: quoteCustomerId,
      vehicleId: vehicle?.id,
      status: 'DRAFT',
      date: today(),
      expiryDate: addDays(7),
      discountPercent: 0,
      notes: `Customer presentation quotation for ${customer?.name ?? 'customer'}.`,
      items: [
        {
          id: createId('li-'),
          kind: 'product',
          refId: selected.id,
          name: selected.name,
          quantity: 1,
          unitPrice: selected.sellingPrice,
          taxRate: selected.taxRate,
          discountPercent: 0,
        },
      ],
    })
    setQuoteOpen(false)
    setSelected(null)
    router.push('/quotations')
  }

  const compatible = (product: Product) => {
    const models = product.compatibleModel
      ? product.compatibleModel.split(',').map((m) => m.trim()).filter(Boolean)
      : []
    return models.length > 0 ? models : ['All models']
  }

  return (
    <div>
      <PageHeader
        title="Customer Presentation"
        subtitle="Showcase parts and accessories to customers on a tablet or counter screen."
        actions={
          <span className="inline-flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm font-medium text-primary">
            <Eye className="h-4 w-4" /> {filtered.length} products ready
          </span>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by part, brand or model…"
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
                'rounded-lg px-3 py-2 text-sm font-medium transition',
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

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((product) => (
          <div
            key={product.id}
            className="group overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:border-primary hover:shadow-md"
          >
            <button
              type="button"
              onClick={() => setSelected(product)}
              className="block w-full text-left"
            >
              <div className="flex h-40 items-center justify-center overflow-hidden bg-gradient-to-br from-gray-100 via-gray-50 to-orange-50">
                {product.image ? (
                  <span className="flex h-full w-full items-center justify-center bg-[#0f1626]">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local SVG artwork */}
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-full w-full object-contain p-3 transition group-hover:scale-105"
                    />
                  </span>
                ) : (
                  <Package className="h-14 w-14 text-primary/30 transition group-hover:scale-105 group-hover:text-primary/50" />
                )}
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="gray">{product.brand}</Badge>
                  <Badge tone="blue">{vehicleCategoryLabel[product.vehicleType]}</Badge>
                </div>
                <h3 className="mt-2 line-clamp-2 text-sm font-semibold text-charcoal">{product.name}</h3>
                <p className="mt-1 text-xs text-gray-500">{compatible(product).join(', ')}</p>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <p className="text-lg font-bold text-primary">{currency(product.sellingPrice)}</p>
                    <p className="text-[11px] text-gray-400">Incl. {product.taxRate}% GST extra</p>
                  </div>
                  <span
                    className={`text-xs font-medium ${product.availableStock > 0 ? 'text-emerald-600' : 'text-red-600'}`}
                  >
                    {product.availableStock > 0 ? `${product.availableStock} ${product.unit} in stock` : 'Out of stock'}
                  </span>
                </div>
              </div>
            </button>
            <div className="flex gap-2 border-t border-gray-100 px-4 py-3">
              <Button variant="secondary" size="sm" className="flex-1" onClick={() => setSelected(product)}>
                <Eye className="mr-1 h-4 w-4" /> Present
              </Button>
              <Button size="sm" className="flex-1" onClick={() => openQuote(product)} disabled={product.availableStock <= 0}>
                <Wrench className="mr-1 h-4 w-4" /> Quote
              </Button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500 sm:col-span-2 xl:col-span-3">
            <Package className="mx-auto mb-2 h-7 w-7 text-gray-300" />
            No products match your search.
          </div>
        )}
      </div>

      {selected && !quoteOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4">
          <div className="relative w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-2 text-gray-600 shadow hover:bg-white"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="grid sm:grid-cols-2">
              <div className="flex min-h-[260px] items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-orange-900">
                <div className="text-center text-white">
                  <Package className="mx-auto h-20 w-20 text-white/40" />
                  <p className="mt-3 text-lg font-semibold">{selected.brand}</p>
                  <p className="text-xs text-white/60">{selected.sku}</p>
                </div>
              </div>
              <div className="p-6">
                <Badge tone="blue">{vehicleCategoryLabel[selected.vehicleType]}</Badge>
                <h2 className="mt-2 text-xl font-bold text-charcoal">{selected.name}</h2>
                <p className="mt-1 text-sm text-gray-500">{selected.description || 'Genuine part from our catalogue.'}</p>
                <p className="mt-4 text-2xl font-bold text-primary">{currency(selected.sellingPrice)}</p>
                <p className="text-xs text-gray-400">+ {selected.taxRate}% GST</p>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-gray-400">Brand</dt>
                    <dd className="font-medium text-charcoal">{selected.brand}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-gray-400">Part number</dt>
                    <dd className="font-medium text-charcoal">{selected.partNumber}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-gray-400">Compatibility</dt>
                    <dd className="font-medium text-charcoal">{compatible(selected).join(', ')}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-gray-400">Availability</dt>
                    <dd className="font-medium text-charcoal">
                      {selected.availableStock > 0 ? `${selected.availableStock} ${selected.unit}` : 'Out of stock'}
                    </dd>
                  </div>
                </dl>
                <div className="mt-6 flex gap-2">
                  <Button className="flex-1" onClick={() => openQuote(selected)} disabled={selected.availableStock <= 0}>
                    Add to quotation <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                  <Button variant="secondary" onClick={() => setSelected(null)}>
                    Close
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        title="Create quotation"
        description={selected ? `${selected.name} · ${currency(selected.sellingPrice)}` : ''}
        width="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setQuoteOpen(false)}>
              Cancel
            </Button>
            <Button onClick={createQuotation} disabled={!quoteCustomerId}>
              Create quotation
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-gray-700">Customer</span>
            <select
              value={quoteCustomerId}
              onChange={(e) => setQuoteCustomerId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm"
            >
              <option value="">Select customer</option>
              {data.customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} — {customer.mobileNumber}
                </option>
              ))}
            </select>
          </label>
          <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
            A draft quotation will be created with this product. You can add labour and other parts from the
            quotations page.
          </p>
        </div>
      </Modal>
    </div>
  )
}
