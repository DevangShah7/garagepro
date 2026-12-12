'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  BadgePercent,
  ChevronRight,
  CircleDot,
  Cog,
  Disc3,
  FileText,
  Filter,
  Fuel,
  Grid2x2,
  Heart,
  LayoutGrid,
  MapPin,
  Mic,
  Minus,
  Package,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  ShoppingCart,
  Star,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import { addDays, createId, currency, lineTotal, today } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { Invoice, LineItem, Product, Quotation } from '@/lib/types'

const WISHLIST_KEY = 'garagepro.store.wishlist.v1'
const CART_KEY = 'garagepro.store.cart.v1'

type CartLine = { productId: string; quantity: number }
type StoreView = 'home' | 'wishlist'
type DocumentKind = 'quotation' | 'invoice'

const price = (value: number) =>
  `₹${Math.round(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`

function categoryStyle(category: string) {
  const key = category.toLowerCase()
  if (key.includes('brake')) return { icon: CircleDot, gradient: 'from-[#2c1214] via-[#1c0c0e] to-[#120709]', glow: 'rgba(248,113,113,0.28)' }
  if (key.includes('filter')) return { icon: Filter, gradient: 'from-[#0f2233] via-[#0a1723] to-[#060e16]', glow: 'rgba(56,189,248,0.25)' }
  if (key.includes('electric')) return { icon: Zap, gradient: 'from-[#241a3d] via-[#170f28] to-[#0d0817]', glow: 'rgba(167,139,250,0.3)' }
  if (key.includes('lubric')) return { icon: Fuel, gradient: 'from-[#33260d] via-[#211809] to-[#140e05]', glow: 'rgba(250,204,21,0.28)' }
  if (key.includes('tyre')) return { icon: Disc3, gradient: 'from-[#1e1e22] via-[#131316] to-[#0a0a0c]', glow: 'rgba(148,163,184,0.22)' }
  if (key.includes('transmission')) return { icon: Cog, gradient: 'from-[#152415] via-[#0d180d] to-[#070f07]', glow: 'rgba(74,222,128,0.24)' }
  if (key.includes('cable')) return { icon: Cog, gradient: 'from-[#1f2230] via-[#14161f] to-[#0a0b10]', glow: 'rgba(125,211,252,0.2)' }
  return { icon: Package, gradient: 'from-[#1a2135] via-[#111728] to-[#090d17]', glow: 'rgba(96,165,250,0.24)' }
}

export default function SparePartsStorePage() {
  const { data, upsert, nextNumber } = useStore()
  const router = useRouter()

  const [view, setView] = useState<StoreView>('home')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [dealsOnly, setDealsOnly] = useState(true)
  const [wishlist, setWishlist] = useState<string[]>([])
  const [cart, setCart] = useState<CartLine[]>([])
  const [detail, setDetail] = useState<Product | null>(null)
  const [detailQty, setDetailQty] = useState(1)
  const [cartOpen, setCartOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [checkoutCustomerId, setCheckoutCustomerId] = useState('')
  const [documentKind, setDocumentKind] = useState<DocumentKind>('quotation')
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const [createdNumber, setCreatedNumber] = useState<string | null>(null)

  // Restore the shopper's saved wishlist and cart on mount (client only).
  useEffect(() => {
    try {
      const savedWishlist = window.localStorage.getItem(WISHLIST_KEY)
      const savedCart = window.localStorage.getItem(CART_KEY)
      /* eslint-disable react-hooks/set-state-in-effect -- one-time hydration-safe restore of local demo state */
      if (savedWishlist) setWishlist(JSON.parse(savedWishlist))
      if (savedCart) setCart(JSON.parse(savedCart))
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      /* ignore corrupt demo storage */
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist))
  }, [wishlist])

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(CART_KEY, JSON.stringify(cart))
  }, [cart])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 1800)
    return () => window.clearTimeout(timer)
  }, [toast])

  const products = useMemo(() => data.products.filter((product) => product.isActive), [data.products])

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((product) => product.category))).sort()
    return ['All', ...unique]
  }, [products])

  const deals = useMemo(
    () => products.filter((product) => product.mrp && product.mrp > product.sellingPrice),
    [products]
  )

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return products.filter((product) => {
      if (category !== 'All' && product.category !== category) return false
      if (dealsOnly && view === 'home' && !(product.mrp && product.mrp > product.sellingPrice)) return false
      if (view === 'wishlist' && !wishlist.includes(product.id)) return false
      if (!term) return true
      return [product.name, product.brand, product.category, product.sku, product.compatibleModel]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [products, query, category, dealsOnly, view, wishlist])

  const maxDiscount = useMemo(() => {
    return deals.reduce((max, product) => {
      const off = product.mrp ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100) : 0
      return Math.max(max, off)
    }, 0)
  }, [deals])

  const cartItems = useMemo(
    () =>
      cart
        .map((line) => ({ line, product: products.find((product) => product.id === line.productId) }))
        .filter((entry): entry is { line: CartLine; product: Product } => Boolean(entry.product)),
    [cart, products]
  )

  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0)
  const cartTotals = useMemo(() => {
    const base = cartItems.reduce((sum, entry) => {
      const totals = lineTotal({
        quantity: entry.line.quantity,
        unitPrice: entry.product.sellingPrice,
        taxRate: entry.product.taxRate,
        discountPercent: 0,
      })
      return { gross: sum.gross + totals.taxable, tax: sum.tax + totals.tax }
    }, { gross: 0, tax: 0 })
    return { ...base, total: base.gross + base.tax }
  }, [cartItems])

  const addToCart = (product: Product, quantity = 1) => {
    if (product.availableStock <= 0) {
      setToast(`${product.name} is out of stock`)
      return
    }
    setCart((previous) => {
      const existing = previous.find((line) => line.productId === product.id)
      if (existing) {
        return previous.map((line) =>
          line.productId === product.id
            ? { ...line, quantity: Math.min(line.quantity + quantity, product.availableStock) }
            : line
        )
      }
      return [...previous, { productId: product.id, quantity: Math.min(quantity, product.availableStock) }]
    })
    setToast(`Added ${quantity > 1 ? `${quantity} × ` : ''}${product.name}`)
  }

  const setQuantity = (productId: string, quantity: number) => {
    const product = products.find((item) => item.id === productId)
    const max = product?.availableStock ?? quantity
    if (quantity <= 0) {
      setCart((previous) => previous.filter((line) => line.productId !== productId))
      return
    }
    setCart((previous) =>
      previous.map((line) =>
        line.productId === productId ? { ...line, quantity: Math.min(quantity, max) } : line
      )
    )
  }

  const toggleWishlist = (productId: string) => {
    setWishlist((previous) =>
      previous.includes(productId)
        ? previous.filter((id) => id !== productId)
        : [...previous, productId]
    )
  }

  const openDetail = (product: Product) => {
    setDetail(product)
    setDetailQty(1)
  }

  const openCart = () => {
    setCheckoutCustomerId(data.customers[0]?.id ?? '')
    setDocumentKind('quotation')
    setCheckoutError(null)
    setCreatedNumber(null)
    setCartOpen(true)
  }

  const createDocument = () => {
    if (cartItems.length === 0) return
    if (!checkoutCustomerId) {
      setCheckoutError('Select a customer to continue.')
      return
    }

    const items: LineItem[] = cartItems.map(({ line, product }) => ({
      id: createId('li-'),
      kind: 'product',
      refId: product.id,
      name: product.name,
      quantity: line.quantity,
      unitPrice: product.sellingPrice,
      taxRate: product.taxRate,
      discountPercent: 0,
    }))

    const customer = data.customers.find((entry) => entry.id === checkoutCustomerId)
    const vehicle = data.vehicles.find((entry) => entry.customerId === checkoutCustomerId)
    const number = nextNumber(documentKind === 'invoice' ? 'invoice' : 'quote')

    if (documentKind === 'invoice') {
      for (const { line, product } of cartItems) {
        const live = products.find((entry) => entry.id === product.id)
        if (!live || live.availableStock < line.quantity) {
          setCheckoutError(
            `${product.name} — only ${live?.availableStock ?? 0} ${product.unit} left in stock.`
          )
          return
        }
      }

      const invoice: Invoice = {
        id: createId('inv-'),
        number,
        customerId: checkoutCustomerId,
        vehicleId: vehicle?.id,
        status: 'OPEN',
        date: today(),
        dueDate: addDays(15),
        discountPercent: 0,
        notes: `Counter sale — ${customer?.name ?? 'walk-in customer'}`,
        termsConditions: data.profile.termsConditions,
        finalizedAt: new Date().toISOString(),
        items,
      }
      upsert('invoices', invoice)
      cartItems.forEach(({ line, product }) => {
        const live = products.find((entry) => entry.id === product.id)
        if (live) upsert('products', { ...live, availableStock: live.availableStock - line.quantity })
      })
    } else {
      const quotation: Quotation = {
        id: createId('q-'),
        number,
        customerId: checkoutCustomerId,
        vehicleId: vehicle?.id,
        status: 'DRAFT',
        date: today(),
        expiryDate: addDays(7),
        discountPercent: 0,
        notes: `Counter quote — ${customer?.name ?? 'walk-in customer'}`,
        items,
      }
      upsert('quotations', quotation)
    }

    setCreatedNumber(number)
    setCheckoutError(null)
    setCart([])
    setDetail(null)
  }

  const goHome = () => {
    setView('home')
    setCategory('All')
    setDealsOnly(true)
    setQuery('')
  }

  return (
    <div className="min-h-screen bg-[#070b16] pb-28 text-white lg:pb-10">
      <div className="mx-auto max-w-5xl px-3 pt-3 lg:px-6 lg:pt-6">
        {/* Brand row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ffd400] text-[#161616] shadow-[0_0_24px_rgba(255,212,0,0.25)]">
              <ShoppingBag className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-[13px] font-bold leading-tight">
                GaragePro <span className="text-[#ffd400]">Spare Parts</span>
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[10px] text-white/45">
                <MapPin className="h-3 w-3" /> Andheri East, Mumbai · Counter pickup
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              aria-label="Back to workshop"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-white/70 transition hover:bg-white/15 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={openCart}
              aria-label="Open cart"
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              <ShoppingCart className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#22c55e] px-1 text-[9px] font-bold text-[#04130a]">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="mt-3 flex items-center gap-2.5 rounded-2xl bg-[#131a2b] px-3.5 py-3 ring-1 ring-white/[0.06] focus-within:ring-[#ffd400]/40">
          <Search className="h-5 w-5 shrink-0 text-white/50" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search for brake pads, engine oil…"
            className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
          />
          <button
            type="button"
            aria-label="Voice search"
            onClick={() => setToast('Voice search is coming soon')}
            className="rounded-full p-1 text-white/40 transition hover:text-white"
          >
            <Mic className="h-4 w-4" />
          </button>
        </div>

        {/* Categories rail */}
        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map((item) => {
            const Icon = item === 'All' ? LayoutGrid : categoryStyle(item).icon
            const active = category === item
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setCategory(item)
                  setView('home')
                }}
                className="flex w-[70px] shrink-0 flex-col items-center gap-1.5"
              >
                <span
                  className={[
                    'flex h-12 w-12 items-center justify-center rounded-2xl transition',
                    active
                      ? 'bg-[#ffd400]/15 text-[#ffd400] ring-1 ring-[#ffd400]/50'
                      : 'bg-white/[0.05] text-white/65 ring-1 ring-white/[0.04] hover:bg-white/10 hover:text-white',
                  ].join(' ')}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <span
                  className={`max-w-full truncate text-[10px] ${active ? 'font-semibold text-white' : 'text-white/50'}`}
                >
                  {item}
                </span>
              </button>
            )
          })}
        </div>

        {/* Banner */}
        <div className="relative mt-3 overflow-hidden rounded-2xl bg-gradient-to-r from-[#1e40af] via-[#2563eb] to-[#0ea5e9] px-4 py-5">
          <div className="absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-12 right-16 h-28 w-28 rounded-full bg-[#ffd400]/25 blur-2xl" />
          <div className="relative">
            <p className="text-[10px] font-medium tracking-[0.28em] text-white/70">WORKSHOP SALE</p>
            <p className="mt-1 text-2xl font-black uppercase leading-none tracking-tight">
              Stock
              <br />
              clearance
            </p>
            <p className="mt-2 inline-flex items-center rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-medium text-white/90">
              Up to {maxDiscount || 20}% off · {deals.length} deals
            </p>
          </div>
          <BadgePercent className="absolute bottom-4 right-4 h-12 w-12 rotate-12 text-white/25" strokeWidth={1.4} />
        </div>

        {/* Tabs */}
        <div className="mt-5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDealsOnly(true)
              setView('home')
            }}
            className={[
              'flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition',
              dealsOnly && view === 'home'
                ? 'bg-[#111a2e] text-white ring-1 ring-white/10'
                : 'text-white/50 hover:text-white',
            ].join(' ')}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ffd400] text-[#171717]">
              <BadgePercent className="h-4 w-4" />
            </span>
            Top Deals
          </button>
          <button
            type="button"
            onClick={() => {
              setDealsOnly(false)
              setView('home')
            }}
            className={[
              'rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition',
              !dealsOnly && view === 'home'
                ? 'bg-[#111a2e] text-white ring-1 ring-white/10'
                : 'text-white/50 hover:text-white',
            ].join(' ')}
          >
            All Parts
          </button>
          {view === 'wishlist' && (
            <span className="ml-auto text-xs text-white/45">{filtered.length} saved</span>
          )}
        </div>

        {view === 'wishlist' && (
          <div className="mt-3 flex items-center gap-2 text-sm text-white/60">
            <Heart className="h-4 w-4 fill-current text-[#ffd400]" /> Your wishlist
          </div>
        )}

        {/* Product grid */}
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((product) => {
            const style = categoryStyle(product.category)
            const Icon = style.icon
            const hasDiscount = Boolean(product.mrp && product.mrp > product.sellingPrice)
            const off = hasDiscount ? (product.mrp ?? 0) - product.sellingPrice : 0
            const inCart = cart.find((line) => line.productId === product.id)?.quantity ?? 0
            const wished = wishlist.includes(product.id)
            const outOfStock = product.availableStock <= 0
            return (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-2xl bg-[#0f1626] ring-1 ring-white/[0.06] transition hover:ring-white/15"
              >
                <div className={`relative aspect-[5/4] overflow-hidden bg-gradient-to-br ${style.gradient}`}>
                  <div
                    className="absolute inset-0"
                    style={{ background: `radial-gradient(circle at 32% 28%, ${style.glow}, transparent 62%)` }}
                  />
                  {product.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local SVG artwork, not optimisable by next/image
                    <img
                      src={product.image}
                      alt={product.name}
                      className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <Icon
                      className="absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 text-white/20 transition group-hover:scale-105 group-hover:text-white/30"
                      strokeWidth={1.1}
                    />
                  )}
                  <span className="absolute left-2 top-2 rounded bg-black/45 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/65 backdrop-blur">
                    {product.brand}
                  </span>
                  <button
                    type="button"
                    aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
                    onClick={() => toggleWishlist(product.id)}
                    className="absolute right-1.5 top-1.5 rounded-full bg-black/35 p-1.5 text-white/60 backdrop-blur transition hover:text-[#ffd400]"
                  >
                    <Heart className={`h-3.5 w-3.5 ${wished ? 'fill-[#ffd400] text-[#ffd400]' : ''}`} />
                  </button>
                  <span className="absolute bottom-2 left-2 rounded bg-black/55 px-1.5 py-0.5 text-[9px] font-medium text-white/75 backdrop-blur">
                    {outOfStock
                      ? 'Out of stock'
                      : product.availableStock <= product.minimumStock
                        ? `Only ${product.availableStock} left`
                        : `${product.availableStock} ${product.unit} in stock`}
                  </span>
                  <button
                    type="button"
                    aria-label={`Add ${product.name} to cart`}
                    disabled={outOfStock}
                    onClick={() => addToCart(product)}
                    className={[
                      'absolute bottom-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-lg border transition',
                      outOfStock
                        ? 'border-white/10 bg-white/5 text-white/25'
                        : inCart > 0
                          ? 'border-[#22c55e] bg-[#22c55e] text-[#04130a]'
                          : 'border-[#22c55e]/60 bg-[#0a1f14]/90 text-[#4ade80] hover:bg-[#16a34a] hover:text-white',
                    ].join(' ')}
                  >
                    {inCart > 0 ? (
                      <span className="text-[11px] font-bold">{inCart}</span>
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="flex flex-1 flex-col p-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-[3px] bg-[#ffd400] px-1.5 py-[1px] text-[12.5px] font-extrabold leading-tight text-[#191919]">
                      {price(product.sellingPrice)}
                    </span>
                    {hasDiscount && (
                      <span className="text-[10.5px] text-white/35 line-through">{price(product.mrp ?? 0)}</span>
                    )}
                  </div>
                  {hasDiscount && (
                    <p className="mt-0.5 text-[10.5px] font-semibold text-[#5b9dff]">{price(off)} OFF</p>
                  )}
                  <button type="button" onClick={() => openDetail(product)} className="mt-1 text-left">
                    <p className="line-clamp-2 text-[12px] font-medium leading-snug text-white/90">
                      {product.name}
                    </p>
                  </button>
                  <div className="mt-auto pt-1.5">
                    {product.rating ? (
                      <div className="flex items-center gap-1 text-[#facc15]">
                        <div className="flex items-center gap-[1px]">
                          {[0, 1, 2, 3, 4].map((index) => (
                            <Star
                              key={index}
                              className={`h-2.5 w-2.5 ${index < Math.round(product.rating ?? 0) ? 'fill-current' : 'opacity-25'}`}
                            />
                          ))}
                        </div>
                        <span className="text-[9.5px] text-white/40">
                          {product.rating.toFixed(1)} ({product.ratingCount ?? 0})
                        </span>
                      </div>
                    ) : (
                      <p className="text-[10px] text-white/35">{product.category}</p>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>

        {filtered.length === 0 && (
          <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-[#0f1626] px-6 py-12 text-center">
            <Package className="mx-auto h-8 w-8 text-white/20" />
            <p className="mt-3 text-sm font-medium text-white/80">
              {view === 'wishlist' ? 'Nothing saved yet' : 'No parts match your search'}
            </p>
            <p className="mt-1 text-xs text-white/40">
              {view === 'wishlist'
                ? 'Tap the heart on a product to keep it here.'
                : 'Try a different keyword or category.'}
            </p>
          </div>
        )}

        {view === 'home' && dealsOnly && (
          <button
            type="button"
            onClick={() => setDealsOnly(false)}
            className="mt-4 flex w-full items-center justify-center gap-3 rounded-2xl bg-[#111a2e] px-4 py-3.5 text-sm font-semibold text-white/85 ring-1 ring-white/[0.06] transition hover:bg-[#172239]"
          >
            <span className="flex -space-x-2">
              {deals.slice(0, 3).map((product) => {
                const Icon = categoryStyle(product.category).icon
                return (
                  <span
                    key={product.id}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1c2740] ring-2 ring-[#111a2e]"
                  >
                    <Icon className="h-3.5 w-3.5 text-white/50" />
                  </span>
                )
              })}
            </span>
            See all products
            <ChevronRight className="h-4 w-4" />
          </button>
        )}

        <p className="mt-4 pb-2 text-center text-[10px] leading-relaxed text-white/25">
          Genuine parts · GST invoice on every sale · Prices exclusive of fitting charges
        </p>
      </div>

      {/* Floating cart bar */}
      {cartCount > 0 && !cartOpen && (
        <button
          type="button"
          onClick={openCart}
          className="fixed bottom-[74px] left-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-full bg-gradient-to-r from-[#16a34a] to-[#22c55e] px-3 py-2.5 text-left shadow-[0_12px_30px_rgba(34,197,94,0.35)] transition hover:brightness-105 lg:bottom-6"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
            <ShoppingCart className="h-5 w-5 text-white" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold leading-tight text-white">
              View cart · {cartCount} {cartCount === 1 ? 'item' : 'items'}
            </span>
            <span className="block text-[11px] text-white/80">{currency(cartTotals.total)} incl. GST</span>
          </span>
          <ChevronRight className="h-5 w-5 text-white/90" />
        </button>
      )}

      {/* Bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.06] bg-[#0a1020]/95 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around px-2 py-1.5">
          {[
            { key: 'home', label: 'Home', icon: ShoppingBag, onClick: goHome, active: view === 'home' },
            {
              key: 'wishlist',
              label: 'Wishlist',
              icon: Heart,
              onClick: () => setView('wishlist'),
              active: view === 'wishlist',
            },
            {
              key: 'categories',
              label: 'Categories',
              icon: Grid2x2,
              onClick: () => setCategoriesOpen(true),
              active: categoriesOpen,
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={`flex min-w-[64px] flex-col items-center gap-1 rounded-xl px-2 py-1.5 ${
                item.active ? 'text-[#ffd400]' : 'text-white/45'
              }`}
            >
              <item.icon className="h-5 w-5" strokeWidth={item.active ? 2.2 : 1.7} />
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          ))}
          <Link
            href="/invoices"
            className="flex min-w-[64px] flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-white/45"
          >
            <Receipt className="h-5 w-5" strokeWidth={1.7} />
            <span className="text-[10px] font-medium">Orders</span>
          </Link>
        </div>
      </nav>

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-4 z-[120] max-w-[90vw] -translate-x-1/2 rounded-full bg-[#0d1a12] px-4 py-2 text-xs font-medium text-[#86efac] ring-1 ring-[#22c55e]/40 shadow-xl">
          {toast}
        </div>
      )}

      {/* Product detail */}
      {detail && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center">
          <button
            type="button"
            aria-label="Close details"
            onClick={() => setDetail(null)}
            className="absolute inset-0 cursor-default"
          />
          <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[#0f1626] ring-1 ring-white/10 sm:rounded-3xl">
            <div className={`relative h-48 bg-gradient-to-br ${categoryStyle(detail.category).gradient}`}>
              <div
                className="absolute inset-0"
                style={{
                  background: `radial-gradient(circle at 35% 30%, ${categoryStyle(detail.category).glow}, transparent 65%)`,
                }}
              />
              {detail.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- local SVG artwork
                <img
                  src={detail.image}
                  alt={detail.name}
                  className="absolute inset-0 h-full w-full object-contain"
                />
              ) : (
                (() => {
                  const Icon = categoryStyle(detail.category).icon
                  return (
                    <Icon
                      className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 text-white/25"
                      strokeWidth={1}
                    />
                  )
                })()
              )}
              <button
                type="button"
                aria-label="Close"
                onClick={() => setDetail(null)}
                className="absolute right-3 top-3 rounded-full bg-black/50 p-2 text-white/70 backdrop-blur hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
              <span className="absolute left-3 top-3 rounded bg-black/45 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/70 backdrop-blur">
                {detail.brand}
              </span>
            </div>

            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold leading-snug text-white">{detail.name}</h2>
                  <p className="mt-1 text-xs text-white/40">
                    {detail.sku} · {detail.category} · {detail.compatibleModel || 'Universal fit'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Save to wishlist"
                  onClick={() => toggleWishlist(detail.id)}
                  className="rounded-full bg-white/[0.06] p-2 text-white/60 hover:text-[#ffd400]"
                >
                  <Heart
                    className={`h-4 w-4 ${wishlist.includes(detail.id) ? 'fill-[#ffd400] text-[#ffd400]' : ''}`}
                  />
                </button>
              </div>

              {detail.rating && (
                <div className="mt-2 flex items-center gap-1.5 text-[#facc15]">
                  {[0, 1, 2, 3, 4].map((index) => (
                    <Star
                      key={index}
                      className={`h-3.5 w-3.5 ${index < Math.round(detail.rating ?? 0) ? 'fill-current' : 'opacity-25'}`}
                    />
                  ))}
                  <span className="ml-1 text-[11px] text-white/45">
                    {detail.rating.toFixed(1)} · {detail.ratingCount ?? 0} ratings
                  </span>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-end gap-2">
                <span className="rounded-[4px] bg-[#ffd400] px-2 py-1 text-xl font-extrabold leading-none text-[#171717]">
                  {price(detail.sellingPrice)}
                </span>
                {detail.mrp && detail.mrp > detail.sellingPrice && (
                  <>
                    <span className="text-sm text-white/35 line-through">{price(detail.mrp)}</span>
                    <span className="text-xs font-semibold text-[#5b9dff]">
                      {price(detail.mrp - detail.sellingPrice)} OFF
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1 text-[11px] text-white/35">
                + {detail.taxRate}% GST · {detail.availableStock} {detail.unit} available
              </p>

              {detail.description && (
                <p className="mt-4 text-sm leading-relaxed text-white/60">{detail.description}</p>
              )}

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  ['Part no.', detail.partNumber],
                  ['Vehicle', detail.vehicleType],
                  ['Unit', detail.unit],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-white/[0.04] px-2 py-2">
                    <p className="text-[9px] uppercase tracking-wide text-white/35">{label}</p>
                    <p className="mt-0.5 truncate text-[11px] font-medium capitalize text-white/80">{value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-center gap-3">
                <div className="flex items-center rounded-xl bg-white/[0.06] ring-1 ring-white/10">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setDetailQty((value) => Math.max(1, value - 1))}
                    className="px-3 py-2.5 text-white/60 hover:text-white"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-6 text-center text-sm font-semibold">{detailQty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() =>
                      setDetailQty((value) => Math.min(detail.availableStock, value + 1))
                    }
                    className="px-3 py-2.5 text-white/60 hover:text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={detail.availableStock <= 0}
                  onClick={() => {
                    addToCart(detail, detailQty)
                    setDetail(null)
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#22c55e] px-4 py-2.5 text-sm font-bold text-[#04130a] transition hover:bg-[#4ade80] disabled:opacity-40"
                >
                  <ShoppingCart className="h-4 w-4" />
                  Add to cart · {price(detail.sellingPrice * detailQty)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Categories sheet */}
      {categoriesOpen && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center">
          <button
            type="button"
            aria-label="Close categories"
            onClick={() => setCategoriesOpen(false)}
            className="absolute inset-0 cursor-default"
          />
          <div className="relative w-full max-w-md rounded-t-3xl bg-[#0f1626] p-5 ring-1 ring-white/10 sm:rounded-3xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">Shop by category</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setCategoriesOpen(false)}
                className="rounded-full bg-white/[0.06] p-2 text-white/60 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {categories.map((item) => {
                const Icon = item === 'All' ? LayoutGrid : categoryStyle(item).icon
                const count = products.filter((product) => item === 'All' || product.category === item).length
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setCategory(item)
                      setView('home')
                      setDealsOnly(false)
                      setCategoriesOpen(false)
                    }}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left ring-1 transition ${
                      category === item
                        ? 'bg-[#ffd400]/10 ring-[#ffd400]/40'
                        : 'bg-white/[0.03] ring-white/[0.06] hover:bg-white/[0.07]'
                    }`}
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-[#ffd400]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-white/85">{item}</span>
                      <span className="block text-[10px] text-white/35">{count} products</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Cart / checkout sheet */}
      {cartOpen && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center">
          <button
            type="button"
            aria-label="Close cart"
            onClick={() => setCartOpen(false)}
            className="absolute inset-0 cursor-default"
          />
          <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[#0f1626] ring-1 ring-white/10 sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
              <div>
                <h2 className="text-base font-semibold">
                  {createdNumber ? 'Order created' : `Your cart · ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
                </h2>
                <p className="text-[11px] text-white/40">
                  {createdNumber ? 'Ready in GaragePro' : 'Counter sale · GST invoice available'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setCartOpen(false)}
                className="rounded-full bg-white/[0.06] p-2 text-white/60 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {createdNumber ? (
              <div className="px-5 py-10 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#16a34a]/15 text-[#4ade80] ring-1 ring-[#22c55e]/40">
                  <Receipt className="h-6 w-6" />
                </span>
                <p className="mt-4 text-lg font-bold text-white">{createdNumber}</p>
                <p className="mt-1 text-sm text-white/50">
                  {documentKind === 'invoice'
                    ? 'Invoice created and stock updated.'
                    : 'Quotation saved as a draft.'}
                </p>
                <div className="mt-6 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      router.push(documentKind === 'invoice' ? '/invoices' : '/quotations')
                    }
                    className="w-full rounded-xl bg-[#22c55e] px-4 py-2.5 text-sm font-bold text-[#04130a] hover:bg-[#4ade80]"
                  >
                    {documentKind === 'invoice' ? 'View invoices' : 'View quotations'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false)
                      setCreatedNumber(null)
                    }}
                    className="w-full rounded-xl bg-white/[0.06] px-4 py-2.5 text-sm font-medium text-white/80 hover:bg-white/10"
                  >
                    Continue shopping
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-2 px-4 py-3">
                  {cartItems.length === 0 && (
                    <div className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center">
                      <ShoppingCart className="mx-auto h-7 w-7 text-white/20" />
                      <p className="mt-2 text-sm text-white/60">Your cart is empty</p>
                      <button
                        type="button"
                        onClick={() => setCartOpen(false)}
                        className="mt-3 text-xs font-medium text-[#ffd400] hover:underline"
                      >
                        Browse parts
                      </button>
                    </div>
                  )}
                  {cartItems.map(({ line, product }) => {
                    const Icon = categoryStyle(product.category).icon
                    return (
                      <div
                        key={product.id}
                        className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-2.5 ring-1 ring-white/[0.05]"
                      >
                        <span
                          className={`relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br ${categoryStyle(product.category).gradient}`}
                        >
                          {product.image ? (
                            // eslint-disable-next-line @next/next/no-img-element -- local SVG artwork
                            <img
                              src={product.image}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Icon className="h-5 w-5 text-white/35" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-medium text-white/90">{product.name}</p>
                          <p className="text-[11px] text-white/40">
                            {price(product.sellingPrice)} · {product.brand}
                          </p>
                          <div className="mt-1 flex items-center gap-2">
                            <div className="flex items-center rounded-lg bg-white/[0.06] ring-1 ring-white/10">
                              <button
                                type="button"
                                aria-label="Decrease"
                                onClick={() => setQuantity(product.id, line.quantity - 1)}
                                className="px-2 py-1 text-white/60 hover:text-white"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="min-w-5 text-center text-[11px] font-semibold">
                                {line.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label="Increase"
                                onClick={() => setQuantity(product.id, line.quantity + 1)}
                                className="px-2 py-1 text-white/60 hover:text-white"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <button
                              type="button"
                              aria-label="Remove item"
                              onClick={() => setQuantity(product.id, 0)}
                              className="text-white/30 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-sm font-semibold text-white">
                          {price(product.sellingPrice * line.quantity)}
                        </p>
                      </div>
                    )
                  })}
                </div>

                {cartItems.length > 0 && (
                  <div className="space-y-3 px-5 pb-5">
                    <div className="rounded-xl bg-white/[0.03] p-3 text-[12px]">
                      <div className="flex justify-between text-white/45">
                        <span>Subtotal</span>
                        <span>{currency(cartTotals.gross)}</span>
                      </div>
                      <div className="mt-1 flex justify-between text-white/45">
                        <span>GST</span>
                        <span>{currency(cartTotals.tax)}</span>
                      </div>
                      <div className="mt-2 flex justify-between border-t border-white/[0.06] pt-2 text-sm font-bold text-white">
                        <span>Total</span>
                        <span>{currency(cartTotals.total)}</span>
                      </div>
                    </div>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium text-white/45">Customer</span>
                      <select
                        value={checkoutCustomerId}
                        onChange={(event) => setCheckoutCustomerId(event.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-[#131a2b] px-3 py-2.5 text-sm text-white focus:border-[#ffd400]/50 focus:outline-none"
                      >
                        <option value="">Walk-in customer</option>
                        {data.customers.map((customer) => (
                          <option key={customer.id} value={customer.id}>
                            {customer.name} — {customer.mobileNumber}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div>
                      <span className="mb-1 block text-[11px] font-medium text-white/45">Create</span>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            ['quotation', 'Quotation', FileText],
                            ['invoice', 'GST invoice', Receipt],
                          ] as const
                        ).map(([value, label, Icon]) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setDocumentKind(value)}
                            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ring-1 transition ${
                              documentKind === value
                                ? 'bg-[#ffd400]/10 text-[#ffd400] ring-[#ffd400]/50'
                                : 'bg-white/[0.03] text-white/60 ring-white/[0.06] hover:text-white'
                            }`}
                          >
                            <Icon className="h-4 w-4" /> {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {checkoutError && (
                      <p className="rounded-lg bg-red-500/10 px-3 py-2 text-[11px] text-red-300 ring-1 ring-red-500/30">
                        {checkoutError}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={createDocument}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#22c55e] px-4 py-3 text-sm font-bold text-[#04130a] transition hover:bg-[#4ade80]"
                    >
                      {documentKind === 'invoice' ? 'Create invoice' : 'Create quotation'} ·{' '}
                      {currency(cartTotals.total)}
                    </button>
                    <p className="text-center text-[10px] text-white/25">
                      {documentKind === 'invoice'
                        ? 'Finalising will deduct these parts from stock.'
                        : 'Quotations do not reserve stock.'}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
