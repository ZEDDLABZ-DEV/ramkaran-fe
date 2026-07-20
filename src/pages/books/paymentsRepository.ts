/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request } from "../../utils/Request"
import { parseClientPayment, type ClientPayment, type PaymentType } from "./types"

/**
 * Client payments API (`/v1/api/books/payments`).
 * A 404 on listing is treated as "no payments yet".
 */

export interface CreatePaymentPayload {
  projectId: string
  /** UTC midnight ISO string */
  date: string
  type: PaymentType
  amount: number
  referenceNumber?: string
  notes?: string
}

const isNotFound = (err: any) => err?.response?.status === 404

export const paymentsRepository = {
  async list(projectId: string): Promise<ClientPayment[]> {
    try {
      const res: any = await Request.get("/v1/api/books/payments", {
        params: { projectId },
      })
      const rows = Array.isArray(res) ? res : res?.data ?? []
      return (rows as any[])
        .map(parseClientPayment)
        .filter((p) => !p.projectId || p.projectId === projectId)
        .sort((a, b) => dayValue(b.date) - dayValue(a.date))
    } catch (err) {
      if (isNotFound(err)) return []
      throw err
    }
  },

  async create(payload: CreatePaymentPayload): Promise<void> {
    await Request.post("/v1/api/books/payments", payload)
  },

  async remove(paymentId: string): Promise<void> {
    await Request.delete(`/v1/api/books/payments/${paymentId}`)
  },
}

const dayValue = (date: string): number => {
  const time = new Date(date).getTime()
  return Number.isNaN(time) ? 0 : time
}
