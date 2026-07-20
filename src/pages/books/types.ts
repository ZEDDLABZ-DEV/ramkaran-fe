/* eslint-disable @typescript-eslint/no-explicit-any */

export interface EntityRef {
  id: string
  name: string
}

/** `supervisor` / `project` may come back as populated objects or plain id strings. */
export const parseEntityRef = (value: any): EntityRef => {
  if (!value) return { id: "", name: "" }
  if (typeof value === "string") return { id: value, name: "" }
  return { id: value.id ?? value._id ?? "", name: value.name ?? "" }
}

const parseId = (raw: any): string => raw?.id ?? raw?._id ?? ""

export interface SiteExpense {
  id: string
  dailyBudgetId: string
  spentBy: EntityRef
  spentById: string
  date: string
  category: string
  amount: number
  description: string
  createdAt: string
}

export const parseSiteExpense = (raw: any): SiteExpense => {
  const spentBy = parseEntityRef(raw?.spentBy)
  return {
    id: parseId(raw),
    dailyBudgetId: raw?.dailyBudgetId ?? "",
    spentBy,
    spentById: raw?.spentById ?? spentBy.id,
    date: raw?.date ?? "",
    category: raw?.category ?? "",
    amount: Number(raw?.amount) || 0,
    description: raw?.description ?? "",
    createdAt: raw?.createdAt ?? "",
  }
}

export type AllocationStatus = "OPEN" | "CLOSED"

export interface FundAllocation {
  id: string
  supervisor: EntityRef
  project: EntityRef
  date: string
  amount: number
  description: string
  createdAt: string
  totalSpent: number
  remaining: number
  expenses: SiteExpense[]
  /** Derived, never stored: remaining <= 0 means CLOSED. */
  status: AllocationStatus
}

export const parseFundAllocation = (raw: any): FundAllocation => {
  const expenses: SiteExpense[] = Array.isArray(raw?.expenses)
    ? raw.expenses.map(parseSiteExpense)
    : []
  const amount = Number(raw?.amount) || 0
  const totalSpent =
    raw?.totalSpent != null
      ? Number(raw.totalSpent) || 0
      : expenses.reduce((sum, e) => sum + e.amount, 0)
  const remaining =
    raw?.remaining != null ? Number(raw.remaining) || 0 : amount - totalSpent

  return {
    id: parseId(raw),
    supervisor: parseEntityRef(raw?.supervisor),
    project: parseEntityRef(raw?.project),
    date: raw?.date ?? "",
    amount,
    description: raw?.description ?? "",
    createdAt: raw?.createdAt ?? "",
    totalSpent,
    remaining,
    expenses,
    status: remaining <= 0 ? "CLOSED" : "OPEN",
  }
}

export type PaymentType = "ADVANCE" | "RUNNING_BILL" | "FINAL_BILL"

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  ADVANCE: "Advance",
  RUNNING_BILL: "Running Bill",
  FINAL_BILL: "Final Bill",
}

/** Accepts advance, running_bill / runningBill, final_bill / finalBill (any case). */
export const parsePaymentType = (value: any): PaymentType => {
  const normalized = String(value ?? "")
    .replace(/[\s-]/g, "_")
    .replace(/([a-z])([A-Z])/g, "$1_$2")
    .toLowerCase()
  if (normalized === "running_bill") return "RUNNING_BILL"
  if (normalized === "final_bill") return "FINAL_BILL"
  return "ADVANCE"
}

export interface ClientPayment {
  id: string
  projectId: string
  date: string
  type: PaymentType
  amount: number
  referenceNumber?: string
  notes?: string
  createdAt: string
}

export const parseClientPayment = (raw: any): ClientPayment => ({
  id: parseId(raw),
  projectId: raw?.projectId ?? parseEntityRef(raw?.project).id,
  date: raw?.date ?? "",
  type: parsePaymentType(raw?.type),
  amount: Number(raw?.amount) || 0,
  referenceNumber: raw?.referenceNumber ?? undefined,
  notes: raw?.notes ?? undefined,
  createdAt: raw?.createdAt ?? "",
})

/** Direct admin expense against a project — separate from supervisor fund allocations. */
export interface AdminProjectExpense {
  id: string
  projectId: string
  date: string
  amount: number
  notes: string
  createdById: string
  createdByName: string
  createdAt: string
}

export const parseAdminProjectExpense = (raw: any): AdminProjectExpense => ({
  id: parseId(raw),
  projectId: raw?.projectId ?? "",
  date: raw?.date ?? "",
  amount: Number(raw?.amount) || 0,
  notes: raw?.notes ?? "",
  createdById: raw?.createdById ?? "",
  createdByName: raw?.createdByName ?? "",
  createdAt: raw?.createdAt ?? "",
})

export interface FinanceFigures {
  contractValue: number
  projectBudget: number
  totalAllocated: number
  /** Supervisor spending against fund allocations. */
  siteExpenses: number
  /** Direct admin project expenses (company funds). */
  adminExpenses: number
  /** siteExpenses + adminExpenses */
  totalExpenses: number
  totalReceived: number
  cashBalance: number
  outstandingAmount: number
  expectedProfit: number
  currentProfit: number
}
