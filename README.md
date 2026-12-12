# GaragePro — Workshop Management System

A complete garage / workshop management app for Indian auto service businesses: customers, vehicles, job cards, quotations, GST invoices, payments, inventory, purchases, expenses, reports and a customer presentation mode.

Built with **Next.js 16 (App Router)**, **React 19**, **TypeScript** and **Tailwind CSS v4**.

**Live demo:** <https://garagepro-eight.vercel.app> — sign in with `owner@garagepro.in` / `garage123`, then open **Spare Parts Store** under Catalogue.

## Getting started

```bash
npm install
npm run dev
```

Open the printed URL (usually <http://localhost:3000>). If port 3000 is busy, Next.js falls back to 3001.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Owner | `owner@garagepro.in` | `garage123` |
| Manager | `manager@garagepro.in` | `garage123` |
| Billing staff | `billing@garagepro.in` | `garage123` |
| Mechanic | `mechanic@garagepro.in` | `garage123` |

## What is included

- **Dashboard** — collections trend, outstanding receivables, active job cards, low-stock alerts, recent jobs and top products.
- **Customers & vehicles** — linked register with validation, search, detail view and cascading deletes.
- **Job cards** — reception-to-delivery workflow with 11 statuses, mechanic assignment, complaints/findings, parts & labour estimate, odometer updates.
- **Quotations** — draft/sent/approved pipeline, conversion rate, one-click conversion to a finalised invoice (with stock validation).
- **Invoices** — GST invoices with CGST/SGST or IGST, discounts, terms, printable preview, payment collection and transactional stock deduction.
- **Payments** — collections ledger with method filters, balance validation and automatic invoice status updates.
- **Inventory** — parts catalogue with SKU uniqueness, reorder levels, stock receive/adjust, archiving and stock valuation.
- **Services & labour** — rate card by vehicle type with duration estimates.
- **Purchases** — suppliers, purchase orders, stock receiving on finalisation and payables.
- **Expenses** — categorised operating costs with spend breakdown.
- **Reports** — date-range revenue/expense/GST summaries, top customers and products, CSV export and print view.
- **Customer presentation** — full-screen product showcase with "add to quotation".
- **Spare Parts Store** (`/spare-parts`) — dark quick-commerce storefront: search, category rail, Top Deals, wishlist, cart with quantity steppers, product detail sheet, and one-tap checkout that creates a draft quotation or a stock-deducting GST invoice.
- **Settings** — business profile, GST defaults, team & roles, JSON backup and demo-data reset.

## Data storage (important)

This build is a **database-free demo**: all records live in the browser under `localStorage` keys
`garagepro.data.v1` and `garagepro.session.v1`. Clearing site data (or **Settings → Data → Reset demo data**)
restores the seeded sample data.

Consequences:

- Data is per-browser and per-device; it is not shared between users.
- There is no server-side authentication — accounts and passwords ship with the demo seed.
- `.prisma/schema.prisma` documents the intended relational model for a future PostgreSQL deployment, but it is
  **not used at runtime** and needs to be validated/migrated before wiring a real database.

## Roles

Navigation is filtered by role. Owners/admins/managers see settings; billing staff focus on quotations, invoices and
payments; mechanics focus on job cards. Role checks are UI-level in this demo.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | ESLint |

## Project structure

```
src/
  app/                 # Route segments (one folder per screen)
  components/          # App shell, page header, line-items editor, UI primitives
  lib/
    types.ts           # Domain model interfaces
    seed.ts            # Sample data
    store.tsx          # localStorage-backed store, auth and CRUD actions
    format.ts          # Currency/date formatting and document totals
    status.ts          # Status tones and labels
```
