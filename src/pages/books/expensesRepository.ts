/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request } from "../../utils/Request"
import { parseAdminProjectExpense, type AdminProjectExpense } from "./types"

/**
 * Admin project expenses API (`/v1/api/books/project-expenses`).
 * Direct admin spending against a project, separate from supervisor fund
 * allocations. A 404 on listing is treated as "no expenses yet".
 */

export interface CreateExpensePayload {
  projectId: string
  /** UTC midnight ISO string */
  date: string
  amount: number
  notes: string
}

const isNotFound = (err: any) => err?.response?.status === 404

export const expensesRepository = {
  async list(projectId: string): Promise<AdminProjectExpense[]> {
    try {
      const res: any = await Request.get("/v1/api/books/project-expenses", {
        params: { projectId },
      })
      const rows = Array.isArray(res) ? res : res?.data ?? []
      return (rows as any[])
        .map(parseAdminProjectExpense)
        .filter((e) => !e.projectId || e.projectId === projectId)
        .sort(byDateDescThenCreatedDesc)
    } catch (err) {
      if (isNotFound(err)) return []
      throw err
    }
  },

  async create(payload: CreateExpensePayload): Promise<void> {
    await Request.post("/v1/api/books/project-expenses", payload)
  },

  async remove(expenseId: string): Promise<void> {
    await Request.delete(`/v1/api/books/project-expenses/${expenseId}`)
  },
}

const dayValue = (date: string): number => {
  const time = new Date(date).getTime()
  return Number.isNaN(time) ? 0 : time
}

const byDateDescThenCreatedDesc = (a: AdminProjectExpense, b: AdminProjectExpense): number =>
  dayValue(b.date) - dayValue(a.date) || dayValue(b.createdAt) - dayValue(a.createdAt)
