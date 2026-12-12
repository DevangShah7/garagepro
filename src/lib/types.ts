export type Role = 'OWNER' | 'ADMIN' | 'MANAGER' | 'BILLING_STAFF' | 'MECHANIC'

export type VehicleCategory = 'car' | 'bike' | 'scooter'

export type PaymentMethod = 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER'

export type JobCardStatus =
  | 'RECEIVED'
  | 'INSPECTION_PENDING'
  | 'ESTIMATE_PREPARED'
  | 'AWAITING_APPROVAL'
  | 'APPROVED'
  | 'REPAIR_IN_PROGRESS'
  | 'ON_HOLD'
  | 'COMPLETED'
  | 'READY_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'

export type QuotationStatus = 'DRAFT' | 'SENT' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'CONVERTED'

export type InvoiceStatus = 'DRAFT' | 'OPEN' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED'

export type ExpenseCategory =
  | 'RENT'
  | 'SALARIES'
  | 'UTILITIES'
  | 'TOOLS'
  | 'TRANSPORT'
  | 'MARKETING'
  | 'MISCELLANEOUS'

export interface User {
  id: string
  name: string
  email: string
  password: string
  role: Role
}

export interface Customer {
  id: string
  name: string
  mobileNumber: string
  alternatePhone?: string
  email?: string
  address: string
  city: string
  state: string
  pinCode: string
  notes?: string
  createdAt: string
}

export interface Vehicle {
  id: string
  customerId: string
  category: VehicleCategory
  manufacturer: string
  model: string
  variant?: string
  registrationNumber: string
  fuelType?: string
  year?: number
  odometer: number
  chassisNumber?: string
  engineNumber?: string
  insuranceExpiry?: string
  notes?: string
}

export interface Product {
  id: string
  name: string
  sku: string
  partNumber: string
  brand: string
  category: string
  description?: string
  sellingPrice: number
  purchasePrice: number
  taxRate: number
  availableStock: number
  minimumStock: number
  unit: string
  vehicleType: VehicleCategory
  compatibleModel?: string
  isActive: boolean
  /** Maximum retail price shown as a strike-through in the storefront. */
  mrp?: number
  rating?: number
  ratingCount?: number
  /** Public path or URL of the part photo shown in the storefront. */
  image?: string
}

export interface Service {
  id: string
  name: string
  category: string
  vehicleType: VehicleCategory
  labourRate: number
  estimatedDuration: number
  description?: string
  isActive: boolean
}

export interface LineItem {
  id: string
  kind: 'product' | 'service'
  refId: string
  name: string
  quantity: number
  unitPrice: number
  taxRate: number
  discountPercent: number
}

export interface JobCard {
  id: string
  number: string
  customerId: string
  vehicleId: string
  odometerIn: number
  odometerOut?: number
  customerComplaints?: string
  inspectionFindings?: string
  status: JobCardStatus
  estimatedCompletionDate?: string
  actualCompletionDate?: string
  assignedMechanicId?: string
  notesInternal?: string
  notesCustomer?: string
  items: LineItem[]
  createdAt: string
}

export interface Quotation {
  id: string
  number: string
  customerId: string
  vehicleId?: string
  status: QuotationStatus
  date: string
  expiryDate?: string
  items: LineItem[]
  discountPercent: number
  notes?: string
}

export interface Invoice {
  id: string
  number: string
  customerId: string
  vehicleId?: string
  quotationId?: string
  status: InvoiceStatus
  date: string
  dueDate?: string
  items: LineItem[]
  discountPercent: number
  notes?: string
  termsConditions?: string
  finalizedAt?: string
}

export interface Payment {
  id: string
  invoiceId: string
  customerId: string
  amount: number
  method: PaymentMethod
  reference?: string
  date: string
  notes?: string
}

export interface Supplier {
  id: string
  name: string
  contactPerson: string
  phone: string
  email?: string
  gstin?: string
  address: string
}

export interface PurchaseItem {
  id: string
  productId: string
  name: string
  quantity: number
  purchasePrice: number
  taxRate: number
}

export interface Purchase {
  id: string
  number: string
  supplierId: string
  date: string
  supplierInvoiceNumber?: string
  items: PurchaseItem[]
  amountPaid: number
  status: 'DRAFT' | 'FINALIZED' | 'CANCELLED'
  notes?: string
}

export interface Expense {
  id: string
  category: ExpenseCategory
  title: string
  amount: number
  method: PaymentMethod
  date: string
  description?: string
}

export interface BusinessProfile {
  name: string
  address: string
  phone: string
  email: string
  gstin: string
  state: string
  pinCode: string
  invoicePrefix: string
  termsConditions: string
  cgstRate: number
  sgstRate: number
  igstRate: number
  useIgst: boolean
  lowStockThreshold: number
}

export interface AppData {
  version: number
  users: User[]
  customers: Customer[]
  vehicles: Vehicle[]
  products: Product[]
  services: Service[]
  jobCards: JobCard[]
  quotations: Quotation[]
  invoices: Invoice[]
  payments: Payment[]
  suppliers: Supplier[]
  purchases: Purchase[]
  expenses: Expense[]
  profile: BusinessProfile
}
