'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Wrench, ShieldCheck, BarChart3, Boxes } from 'lucide-react'
import { useStore } from '@/lib/store'

const demoAccounts = [
  { label: 'Owner', email: 'owner@garagepro.in' },
  { label: 'Manager', email: 'manager@garagepro.in' },
  { label: 'Billing', email: 'billing@garagepro.in' },
  { label: 'Mechanic', email: 'mechanic@garagepro.in' },
]

export default function LoginPage() {
  const { login } = useStore()
  const router = useRouter()
  const [email, setEmail] = useState('owner@garagepro.in')
  const [password, setPassword] = useState('garage123')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const user = login(email, password)
    if (!user) {
      setError('Invalid email or password. Demo password is garage123.')
      setBusy(false)
      return
    }
    router.replace('/dashboard')
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-charcoal p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary">
            <Wrench className="h-5 w-5" />
          </span>
          <div>
            <p className="text-lg font-bold">GaragePro</p>
            <p className="text-xs text-gray-400">Workshop Management System</p>
          </div>
        </div>

        <div>
          <h1 className="max-w-md text-4xl font-bold leading-tight">
            Run your garage like a modern business.
          </h1>
          <p className="mt-4 max-w-md text-gray-400">
            Job cards, quotations, GST invoices, inventory, payments and reports — all in one place.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {[
              { icon: Boxes, label: 'Live stock control' },
              { icon: ShieldCheck, label: 'Role-based access' },
              { icon: BarChart3, label: 'Revenue insights' },
              { icon: Wrench, label: 'Job card workflow' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3 rounded-lg bg-white/5 p-3">
                <item.icon className="h-5 w-5 text-primary" />
                <span className="text-sm text-gray-200">{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-gray-500">GaragePro v1.0 · Built by Devang Shah</p>
      </div>

      <div className="flex items-center justify-center bg-gray-50 px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
              <Wrench className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold text-charcoal">GaragePro</span>
          </div>

          <h2 className="text-2xl font-bold text-charcoal">Sign in</h2>
          <p className="mt-1 text-sm text-gray-500">Use a demo account below to explore the system.</p>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-inset ring-red-200">
              {error}
            </div>
          )}

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:opacity-60"
            >
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="mt-8">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
              Demo accounts · password garage123
            </p>
            <div className="grid grid-cols-2 gap-2">
              {demoAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setEmail(account.email)
                    setPassword('garage123')
                    setError(null)
                  }}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-xs transition hover:border-primary hover:bg-primary/5"
                >
                  <span className="block font-semibold text-charcoal">{account.label}</span>
                  <span className="block truncate text-gray-500">{account.email}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
