'use client'

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { seedData } from './seed'
import type { AppData, BusinessProfile, User } from './types'

const DATA_KEY = 'garagepro.data.v1'
const SESSION_KEY = 'garagepro.session.v1'

type CollectionKey =
  | 'customers'
  | 'vehicles'
  | 'products'
  | 'services'
  | 'jobCards'
  | 'quotations'
  | 'invoices'
  | 'payments'
  | 'suppliers'
  | 'purchases'
  | 'expenses'

type RecordOf<K extends CollectionKey> = AppData[K][number]

interface StoreValue {
  data: AppData
  session: User | null
  ready: boolean
  login: (email: string, password: string) => User | null
  logout: () => void
  upsert: <K extends CollectionKey>(key: K, record: RecordOf<K>) => void
  remove: (key: CollectionKey, id: string) => void
  updateProfile: (profile: BusinessProfile) => void
  nextNumber: (kind: 'job' | 'quote' | 'invoice' | 'purchase', date?: string) => string
  resetData: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

function loadData(): AppData {
  if (typeof window === 'undefined') return seedData
  try {
    const raw = window.localStorage.getItem(DATA_KEY)
    if (!raw) return seedData
    const parsed = JSON.parse(raw) as AppData
    if (!parsed || parsed.version !== seedData.version) return seedData
    // Fill in storefront presentation fields (list price, rating, photo) that a
    // workspace saved before the store existed would be missing.
    const products = parsed.products?.map((product) => {
      const seeded = seedData.products.find((entry) => entry.id === product.id)
      if (!seeded) return product
      return {
        ...product,
        mrp: product.mrp ?? seeded.mrp,
        rating: product.rating ?? seeded.rating,
        ratingCount: product.ratingCount ?? seeded.ratingCount,
        image: product.image ?? seeded.image,
      }
    })
    return {
      ...seedData,
      ...parsed,
      products: products ?? seedData.products,
      profile: { ...seedData.profile, ...parsed.profile },
    }
  } catch {
    return seedData
  }
}

function loadSession(): User | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as User
    return parsed?.email ? parsed : null
  } catch {
    return null
  }
}

const prefixFor = (kind: 'job' | 'quote' | 'invoice' | 'purchase') => {
  switch (kind) {
    case 'job':
      return 'JC'
    case 'quote':
      return 'QT'
    case 'invoice':
      return 'INV'
    default:
      return 'PO'
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(seedData)
  const [session, setSession] = useState<User | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // Client-only hydration: restore the persisted workspace once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setData(loadData())
    setSession(loadSession())
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready || typeof window === 'undefined') return
    window.localStorage.setItem(DATA_KEY, JSON.stringify(data))
  }, [data, ready])

  const login = useCallback(
    (email: string, password: string) => {
      const user = data.users.find(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password
      )
      if (!user) return null
      setSession(user)
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify(user))
      }
      return user
    },
    [data.users]
  )

  const logout = useCallback(() => {
    setSession(null)
    if (typeof window !== 'undefined') window.localStorage.removeItem(SESSION_KEY)
  }, [])

  const upsert = useCallback(<K extends CollectionKey>(key: K, record: RecordOf<K>) => {
    setData((prev) => {
      const list = prev[key] as unknown as Array<{ id: string }>
      const exists = list.some((item) => item.id === (record as { id: string }).id)
      const nextList = exists
        ? list.map((item) => (item.id === (record as { id: string }).id ? record : item))
        : [record, ...list]
      return { ...prev, [key]: nextList }
    })
  }, [])

  const remove = useCallback((key: CollectionKey, id: string) => {
    setData((prev) => {
      const list = prev[key] as unknown as Array<{ id: string }>
      return { ...prev, [key]: list.filter((item) => item.id !== id) }
    })
  }, [])

  const updateProfile = useCallback((profile: BusinessProfile) => {
    setData((prev) => ({ ...prev, profile }))
  }, [])

  const nextNumber = useCallback(
    (kind: 'job' | 'quote' | 'invoice' | 'purchase', docDate?: string) => {
      const prefix = prefixFor(kind)
      const year = (docDate ? new Date(docDate) : new Date()).getFullYear()
      const counts: Record<string, number> = {
        job: data.jobCards.length,
        quote: data.quotations.length,
        invoice: data.invoices.length,
        purchase: data.purchases.length,
      }
      let seq = counts[kind] + 1
      let candidate = `${prefix}-${year}-${String(seq).padStart(4, '0')}`
      const existing = new Set<string>([
        ...data.jobCards.map((x) => x.number),
        ...data.quotations.map((x) => x.number),
        ...data.invoices.map((x) => x.number),
        ...data.purchases.map((x) => x.number),
      ])
      while (existing.has(candidate)) {
        seq += 1
        candidate = `${prefix}-${year}-${String(seq).padStart(4, '0')}`
      }
      return candidate
    },
    [data.jobCards, data.quotations, data.invoices, data.purchases]
  )

  const resetData = useCallback(() => {
    setData(seedData)
  }, [])

  const value = useMemo<StoreValue>(
    () => ({
      data,
      session,
      ready,
      login,
      logout,
      upsert,
      remove,
      updateProfile,
      nextNumber,
      resetData,
    }),
    [data, session, ready, login, logout, upsert, remove, updateProfile, nextNumber, resetData]
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}

export function useCustomerName(id: string) {
  const { data } = useStore()
  return data.customers.find((c) => c.id === id)?.name ?? 'Walk-in customer'
}

export function invoicePaid(invoiceId: string, data: AppData) {
  return data.payments
    .filter((p) => p.invoiceId === invoiceId)
    .reduce((sum, p) => sum + p.amount, 0)
}

export function useInvoicePaid(invoiceId: string) {
  const { data } = useStore()
  return invoicePaid(invoiceId, data)
}
