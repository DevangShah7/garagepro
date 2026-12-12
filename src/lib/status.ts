import type { BadgeTone } from '@/components/ui/badge'
import type { InvoiceStatus, JobCardStatus, QuotationStatus } from './types'

export const jobStatusTone: Record<JobCardStatus, BadgeTone> = {
  RECEIVED: 'gray',
  INSPECTION_PENDING: 'amber',
  ESTIMATE_PREPARED: 'blue',
  AWAITING_APPROVAL: 'amber',
  APPROVED: 'blue',
  REPAIR_IN_PROGRESS: 'purple',
  ON_HOLD: 'red',
  COMPLETED: 'green',
  READY_FOR_DELIVERY: 'green',
  DELIVERED: 'green',
  CANCELLED: 'red',
}

export const quotationStatusTone: Record<QuotationStatus, BadgeTone> = {
  DRAFT: 'gray',
  SENT: 'blue',
  APPROVED: 'green',
  REJECTED: 'red',
  EXPIRED: 'amber',
  CONVERTED: 'purple',
}

export const invoiceStatusTone: Record<InvoiceStatus, BadgeTone> = {
  DRAFT: 'gray',
  OPEN: 'amber',
  PARTIALLY_PAID: 'blue',
  PAID: 'green',
  CANCELLED: 'red',
}

export const paymentMethodLabel: Record<string, string> = {
  CASH: 'Cash',
  UPI: 'UPI',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
}

export const expenseCategoryLabel: Record<string, string> = {
  RENT: 'Rent',
  SALARIES: 'Salaries',
  UTILITIES: 'Utilities',
  TOOLS: 'Tools',
  TRANSPORT: 'Transport',
  MARKETING: 'Marketing',
  MISCELLANEOUS: 'Miscellaneous',
}

export const vehicleCategoryLabel: Record<string, string> = {
  car: 'Car',
  bike: 'Bike',
  scooter: 'Scooter',
}
