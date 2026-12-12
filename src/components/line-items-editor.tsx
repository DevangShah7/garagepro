'use client'

import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { createId, currency, lineTotal } from '@/lib/format'
import type { LineItem, Product, Service } from '@/lib/types'

export function LineItemsEditor({
  items,
  onChange,
  products,
  services,
}: {
  items: LineItem[]
  onChange: (items: LineItem[]) => void
  products: Product[]
  services: Service[]
}) {
  const [kind, setKind] = useState<'product' | 'service'>('service')
  const [refId, setRefId] = useState('')
  const [quantity, setQuantity] = useState('1')

  const options =
    kind === 'product'
      ? products.filter((p) => p.isActive).map((p) => ({ id: p.id, name: p.name }))
      : services.filter((s) => s.isActive).map((s) => ({ id: s.id, name: s.name }))

  const add = () => {
    const id = refId || options[0]?.id
    if (!id) return
    const qty = Math.max(Number(quantity) || 1, 1)
    let item: LineItem
    if (kind === 'product') {
      const product = products.find((p) => p.id === id)
      if (!product) return
      item = {
        id: createId('li-'),
        kind: 'product',
        refId: id,
        name: product.name,
        quantity: qty,
        unitPrice: product.sellingPrice,
        taxRate: product.taxRate,
        discountPercent: 0,
      }
    } else {
      const service = services.find((s) => s.id === id)
      if (!service) return
      item = {
        id: createId('li-'),
        kind: 'service',
        refId: id,
        name: service.name,
        quantity: qty,
        unitPrice: service.labourRate,
        taxRate: 18,
        discountPercent: 0,
      }
    }
    onChange([...items, item])
    setRefId('')
    setQuantity('1')
  }

  const update = (id: string, patch: Partial<LineItem>) => {
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-lg border border-gray-200">
        <Table className="w-full text-sm">
          <TableHeader>
            <TableRow className="bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
              <th className="px-3 py-2 font-medium">Item</th>
              <th className="w-20 px-2 py-2 text-right font-medium">Qty</th>
              <th className="w-28 px-2 py-2 text-right font-medium">Rate</th>
              <th className="w-20 px-2 py-2 text-right font-medium">Disc %</th>
              <th className="w-16 px-2 py-2 text-right font-medium">GST</th>
              <th className="w-28 px-3 py-2 text-right font-medium">Total</th>
              <th className="w-10 px-2 py-2" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell className="px-3 py-6 text-center text-sm text-gray-500">
                  No items yet. Add parts or labour below.
                </TableCell>
              </TableRow>
            )}
            {items.map((item) => {
              const totals = lineTotal(item)
              return (
                <TableRow key={item.id} className="border-t border-gray-100">
                  <TableCell className="px-3 py-2">
                    <p className="font-medium text-charcoal">{item.name}</p>
                    <p className="text-xs capitalize text-gray-500">{item.kind}</p>
                  </TableCell>
                  <TableCell className="px-2 py-2">
                    <Input
                      type="number"
                      min={1}
                      value={String(item.quantity)}
                      onChange={(e) => update(item.id, { quantity: Math.max(Number(e.target.value) || 1, 1) })}
                      className="px-2 py-1.5 text-right text-sm"
                    />
                  </TableCell>
                  <TableCell className="px-2 py-2">
                    <Input
                      type="number"
                      value={String(item.unitPrice)}
                      onChange={(e) => update(item.id, { unitPrice: Math.max(Number(e.target.value) || 0, 0) })}
                      className="px-2 py-1.5 text-right text-sm"
                    />
                  </TableCell>
                  <TableCell className="px-2 py-2">
                    <Input
                      type="number"
                      value={String(item.discountPercent)}
                      onChange={(e) =>
                        update(item.id, {
                          discountPercent: Math.min(Math.max(Number(e.target.value) || 0, 0), 100),
                        })
                      }
                      className="px-2 py-1.5 text-right text-sm"
                    />
                  </TableCell>
                  <TableCell className="px-2 py-2 text-right text-gray-600">{item.taxRate}%</TableCell>
                  <TableCell className="px-3 py-2 text-right font-medium text-charcoal">
                    {currency(totals.total)}
                  </TableCell>
                  <TableCell className="px-2 py-2">
                    <button
                      type="button"
                      onClick={() => onChange(items.filter((i) => i.id !== item.id))}
                      className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
                      title="Remove"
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

      <div className="flex flex-col gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 sm:flex-row sm:items-end">
        <label className="block sm:w-32">
          <span className="mb-1 block text-xs font-medium text-gray-500">Type</span>
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as 'product' | 'service')
              setRefId('')
            }}
            className="w-full rounded-md border border-gray-300 bg-white px-2 py-2 text-sm"
          >
            <option value="service">Labour</option>
            <option value="product">Part</option>
          </select>
        </label>
        <label className="block flex-1">
          <span className="mb-1 block text-xs font-medium text-gray-500">
            {kind === 'product' ? 'Product' : 'Service'}
          </span>
          <select
            value={refId}
            onChange={(e) => setRefId(e.target.value)}
            className="w-full rounded-md border border-gray-300 bg-white px-2 py-2 text-sm"
          >
            <option value="">Select {kind === 'product' ? 'product' : 'service'}</option>
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block sm:w-24">
          <span className="mb-1 block text-xs font-medium text-gray-500">Qty</span>
          <Input type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} className="px-2 py-2 text-sm" />
        </label>
        <Button onClick={add} disabled={options.length === 0}>
          <Plus className="mr-1 h-4 w-4" /> Add
        </Button>
      </div>
    </div>
  )
}
