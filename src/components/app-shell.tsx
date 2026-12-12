'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  Users,
  Car,
  Package,
  Wrench,
  ClipboardList,
  FileText,
  Receipt,
  Wallet,
  ShoppingCart,
  ShoppingBag,
  TrendingUp,
  Settings,
  LogOut,
  Menu,
  X,
  Eye,
  ChevronRight,
} from 'lucide-react'
import { useStore } from '@/lib/store'
import { initials, titleCase } from '@/lib/format'

interface NavItem {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  roles?: string[]
}

const sections: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview',
    items: [{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Operations',
    items: [
      { href: '/job-cards', label: 'Job Cards', icon: ClipboardList },
      { href: '/customers', label: 'Customers', icon: Users },
      { href: '/vehicles', label: 'Vehicles', icon: Car },
    ],
  },
  {
    title: 'Billing',
    items: [
      { href: '/quotations', label: 'Quotations', icon: FileText },
      { href: '/invoices', label: 'Invoices', icon: Receipt },
      { href: '/payments', label: 'Payments', icon: Wallet },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { href: '/inventory', label: 'Inventory', icon: Package },
      { href: '/spare-parts', label: 'Spare Parts Store', icon: ShoppingBag },
      { href: '/services', label: 'Services & Labour', icon: Wrench },
      { href: '/customer-presentation', label: 'Presentation', icon: Eye },
    ],
  },
  {
    title: 'Procurement',
    items: [
      { href: '/purchases', label: 'Purchases', icon: ShoppingCart },
      { href: '/expenses', label: 'Expenses', icon: Wallet },
    ],
  },
  {
    title: 'Insights',
    items: [{ href: '/reports', label: 'Reports', icon: TrendingUp }],
  },
  {
    title: 'Admin',
    items: [
      {
        href: '/settings',
        label: 'Settings',
        icon: Settings,
        roles: ['OWNER', 'ADMIN', 'MANAGER'],
      },
    ],
  },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const { session, logout } = useStore()
  const router = useRouter()

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 border-b border-gray-200 px-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-base font-bold text-white">
          G
        </span>
        <div>
          <p className="text-base font-bold leading-tight text-charcoal">GaragePro</p>
          <p className="text-[11px] text-gray-400">Workshop Manager</p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {sections.map((section) => {
          const items = section.items.filter(
            (item) => !item.roles || (session && item.roles.includes(session.role))
          )
          if (items.length === 0) return null
          return (
            <div key={section.title}>
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                {section.title}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(item.href + '/')
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={[
                        'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
                        active
                          ? 'bg-primary/10 text-primary'
                          : 'text-gray-600 hover:bg-gray-100 hover:text-charcoal',
                      ].join(' ')}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="flex-1">{item.label}</span>
                      {active && <ChevronRight className="h-3.5 w-3.5" />}
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      <div className="border-t border-gray-200 p-3">
        {session && (
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
              {initials(session.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-charcoal">{session.name}</p>
              <p className="text-[11px] text-gray-400">{titleCase(session.role)}</p>
            </div>
            <button
              type="button"
              title="Sign out"
              onClick={() => {
                logout()
                router.replace('/login')
              }}
              className="rounded-md p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-red-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
        <p className="px-2 pt-2 text-[11px] text-gray-400">GaragePro v1.0 · Devang Shah</p>
      </div>
    </div>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, session } = useStore()
  const pathname = usePathname()
  const router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)

  const isLogin = pathname === '/login'
  const isStorefront = pathname.startsWith('/spare-parts')

  useEffect(() => {
    if (!ready) return
    if (!session && !isLogin) {
      router.replace('/login')
    }
    if (session && isLogin) {
      router.replace('/dashboard')
    }
  }, [ready, session, isLogin, router])

  if (isLogin) {
    return <>{children}</>
  }

  if (!ready || !session) {
    return (
      <div
        className={[
          'flex min-h-screen items-center justify-center',
          isStorefront ? 'bg-[#070b16]' : 'bg-gray-50',
        ].join(' ')}
      >
        <div
          className={[
            'flex items-center gap-3',
            isStorefront ? 'text-white/50' : 'text-gray-500',
          ].join(' ')}
        >
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="text-sm">Loading GaragePro…</span>
        </div>
      </div>
    )
  }

  if (isStorefront) {
    return <div className="min-h-screen bg-[#070b16]">{children}</div>
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-gray-200 bg-white lg:block">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-md p-1 text-gray-400 hover:bg-gray-100"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-gray-200 bg-white/90 px-4 backdrop-blur lg:px-8">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-2 text-gray-600 hover:bg-gray-100 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-gray-500">
              {sections.flatMap((s) => s.items).find((i) => pathname === i.href)?.label ??
                'GaragePro'}
            </p>
          </div>
          <span className="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200 sm:inline">
            ● Demo data · saved locally
          </span>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  )
}
