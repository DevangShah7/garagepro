'use client'

import { useState } from 'react'
import { Download, RefreshCw, Save, Settings, Shield, Users } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmDialog } from '@/components/ui/modal'
import { titleCase } from '@/lib/format'
import { useStore } from '@/lib/store'
import type { BusinessProfile } from '@/lib/types'

type Tab = 'business' | 'tax' | 'team' | 'data'

export default function SettingsPage() {
  const { data, updateProfile, resetData } = useStore()
  const [tab, setTab] = useState<Tab>('business')
  const [form, setForm] = useState<BusinessProfile>(data.profile)
  const [saved, setSaved] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = (patch: Partial<BusinessProfile>) => {
    setForm({ ...form, ...patch })
    setSaved(false)
  }

  const save = () => {
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) {
      setError('Business name, email and phone are required.')
      return
    }
    if (form.gstin.trim() && !/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}\d{1}[Z]{1}[A-Z\d]{1}$/.test(form.gstin.trim())) {
      setError('GSTIN does not look valid (expected 15 characters, e.g. 27AABCG1234H1Z9).')
      return
    }
    setError(null)
    updateProfile(form)
    setSaved(true)
  }

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'garagepro-backup.json'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const tabs: { value: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: 'business', label: 'Business profile', icon: Settings },
    { value: 'tax', label: 'Tax & invoicing', icon: Shield },
    { value: 'team', label: 'Team & roles', icon: Users },
    { value: 'data', label: 'Data', icon: Download },
  ]

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Business profile, GST defaults, team access and data controls."
        actions={
          tab === 'business' || tab === 'tax' ? (
            <Button onClick={save}>
              <Save className="mr-2 h-4 w-4" /> {saved ? 'Saved' : 'Save changes'}
            </Button>
          ) : undefined
        }
      />

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-inset ring-red-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-4">
        <nav className="space-y-1">
          {tabs.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              className={[
                'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition',
                tab === item.value ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100',
              ].join(' ')}
            >
              <item.icon className="h-4 w-4" /> {item.label}
            </button>
          ))}
        </nav>

        <div className="lg:col-span-3">
          {tab === 'business' && (
            <Section title="Business profile" description="Shown on invoices, quotations and customer documents.">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Field label="Business name" required>
                    <Input value={form.name} onChange={(e) => set({ name: e.target.value })} />
                  </Field>
                </div>
                <Field label="Phone" required>
                  <Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
                </Field>
                <Field label="Email" required>
                  <Input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Address">
                    <Input rows={2} value={form.address} onChange={(e) => set({ address: e.target.value })} />
                  </Field>
                </div>
                <Field label="State">
                  <Input value={form.state} onChange={(e) => set({ state: e.target.value })} />
                </Field>
                <Field label="PIN code">
                  <Input value={form.pinCode} onChange={(e) => set({ pinCode: e.target.value })} maxLength={6} />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="GSTIN">
                    <Input value={form.gstin} onChange={(e) => set({ gstin: e.target.value.toUpperCase() })} maxLength={15} />
                  </Field>
                </div>
              </div>
            </Section>
          )}

          {tab === 'tax' && (
            <div className="space-y-6">
              <Section title="Tax defaults" description="Applied to new invoices unless overridden per line.">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="CGST rate (%)">
                    <Input type="number" value={String(form.cgstRate)} onChange={(e) => set({ cgstRate: Number(e.target.value) })} />
                  </Field>
                  <Field label="SGST rate (%)">
                    <Input type="number" value={String(form.sgstRate)} onChange={(e) => set({ sgstRate: Number(e.target.value) })} />
                  </Field>
                  <Field label="IGST rate (%)">
                    <Input type="number" value={String(form.igstRate)} onChange={(e) => set({ igstRate: Number(e.target.value) })} />
                  </Field>
                </div>
                <label className="mt-4 flex items-center gap-3 rounded-lg border border-gray-200 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={form.useIgst}
                    onChange={(e) => set({ useIgst: e.target.checked })}
                    className="h-4 w-4 rounded border-gray-300 text-primary"
                  />
                  <span className="text-sm text-gray-700">
                    Charge IGST for inter-state supplies
                    <span className="block text-xs text-gray-500">
                      When off, invoices split tax between CGST and SGST.
                    </span>
                  </span>
                </label>
              </Section>

              <Section title="Invoicing" description="Numbering and default terms.">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Invoice prefix">
                    <Input value={form.invoicePrefix} onChange={(e) => set({ invoicePrefix: e.target.value.toUpperCase() })} />
                  </Field>
                  <Field label="Low stock threshold">
                    <Input
                      type="number"
                      value={String(form.lowStockThreshold)}
                      onChange={(e) => set({ lowStockThreshold: Number(e.target.value) })}
                    />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Default terms & conditions">
                      <Input rows={3} value={form.termsConditions} onChange={(e) => set({ termsConditions: e.target.value })} />
                    </Field>
                  </div>
                </div>
              </Section>
            </div>
          )}

          {tab === 'team' && (
            <Section title="Team & roles" description="Demo accounts bundled with this workspace. Passwords are stored locally for the demo.">
              <div className="divide-y divide-gray-100">
                {data.users.map((user) => (
                  <div key={user.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-medium text-charcoal">{user.name}</p>
                      <p className="text-xs text-gray-500">{user.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={user.role === 'OWNER' ? 'purple' : user.role === 'MANAGER' ? 'blue' : 'gray'}>
                        {titleCase(user.role)}
                      </Badge>
                      <span className="font-mono text-xs text-gray-400">{user.password}</span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
                Role-based permissions: Owners and managers can access settings and reports. Billing staff manage
                invoices and payments. Mechanics focus on job cards.
              </p>
            </Section>
          )}

          {tab === 'data' && (
            <Section title="Data controls" description="This build stores data in your browser so you can evaluate the workflow without a database.">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-gray-200 p-4">
                  <p className="text-sm font-semibold text-charcoal">Export backup</p>
                  <p className="mt-1 text-xs text-gray-500">Download all customers, vehicles, job cards, invoices and settings as JSON.</p>
                  <Button variant="secondary" className="mt-3" onClick={exportJson}>
                    <Download className="mr-2 h-4 w-4" /> Download JSON
                  </Button>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50/50 p-4">
                  <p className="text-sm font-semibold text-red-700">Reset demo data</p>
                  <p className="mt-1 text-xs text-red-600/80">Restore the original sample customers, stock and invoices. This cannot be undone.</p>
                  <Button
                    variant="secondary"
                    className="mt-3 border-red-300 text-red-700"
                    onClick={() => setResetOpen(true)}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" /> Reset data
                  </Button>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {[
                  ['Customers', data.customers.length],
                  ['Vehicles', data.vehicles.length],
                  ['Invoices', data.invoices.length],
                  ['Payments', data.payments.length],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-lg bg-gray-50 p-3">
                    <p className="text-xs text-gray-500">{label}</p>
                    <p className="text-lg font-bold text-charcoal">{value}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {tab !== 'team' && tab !== 'data' && (
            <div className="mt-4 flex justify-end">
              <Button onClick={save}>
                <Save className="mr-2 h-4 w-4" /> {saved ? 'Saved' : 'Save changes'}
              </Button>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetData()
          setForm(data.profile)
          setSaved(false)
        }}
        title="Reset demo data?"
        message="All changes will be discarded and the original sample data will be restored."
        confirmLabel="Reset data"
      />
    </div>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-charcoal">{title}</h2>
        {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      </div>
      {children}
    </div>
  )
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </span>
      {children}
    </label>
  )
}
