/* eslint-disable @typescript-eslint/no-explicit-any */
import dayjs, { type Dayjs } from "dayjs"
import type {
  AdminProjectExpense,
  ClientPayment,
  FinanceFigures,
  FundAllocation,
} from "./types"

/** Whole-rupee Indian currency formatting; negatives shown as-is. */
export const formatINR = (value?: number | null): string =>
  value == null || Number.isNaN(value)
    ? "—"
    : Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(value)

export const formatDate = (date?: string | null): string =>
  date ? dayjs(date).format("DD MMM YYYY") : "Not set"

/** Backend expects dates as UTC midnight ISO strings, e.g. 2026-07-04T00:00:00.000Z */
export const toUtcMidnightIso = (date: Dayjs): string =>
  new Date(Date.UTC(date.year(), date.month(), date.date())).toISOString()

/** If contractValue is missing or 0, fall back to budget. */
export const resolveContractValue = (project: any): number =>
  Number(project?.contractValue) || Number(project?.budget) || 0

export const computeFinanceFigures = (
  project: any,
  allocations: FundAllocation[],
  payments: ClientPayment[],
  adminProjectExpenses: AdminProjectExpense[] = []
): FinanceFigures => {
  const projectBudget = Number(project?.budget) || 0
  const contractValue = resolveContractValue(project)
  const totalAllocated = allocations.reduce((sum, a) => sum + a.amount, 0)
  const siteExpenses = allocations.reduce(
    (sum, a) => sum + a.expenses.reduce((s, e) => s + e.amount, 0),
    0
  )
  const adminExpenses = adminProjectExpenses.reduce((sum, e) => sum + e.amount, 0)
  const totalExpenses = siteExpenses + adminExpenses
  const totalReceived = payments.reduce((sum, p) => sum + p.amount, 0)

  return {
    contractValue,
    projectBudget,
    totalAllocated,
    siteExpenses,
    adminExpenses,
    totalExpenses,
    totalReceived,
    // Admin expenses are paid from company funds and must never reduce
    // the supervisor's cash balance.
    cashBalance: totalAllocated - siteExpenses,
    outstandingAmount: contractValue - totalReceived,
    expectedProfit: contractValue - projectBudget,
    currentProfit: totalReceived - totalExpenses,
  }
}
