/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useState } from "react"
import moment from "moment"
import { Request } from "../utils/Request"

// Valid backend GRN statuses — never fabricate these from item quantities
export const GRN_STATUSES = ["PENDING", "COMPLETED", "PARTIALLY_RECEIVED", "REJECTED"] as const
export type GRNStatus = typeof GRN_STATUSES[number]

// A single line on a GRN as returned by the backend
export interface GRNItem {
  id?: string
  purchaseOrderItemId: string
  itemName?: string
  unit?: string
  orderedQuantity?: number
  receivedQuantity: number
  damagedQuantity: number
  pendingQuantity?: number
  remarks?: string
}

export interface GRN {
  id: string
  grnNumber?: string
  purchaseOrderId: string
  receivedBy: string
  receivedDate: string
  status: GRNStatus
  remarks?: string
  items: GRNItem[]
  createdAt?: string
  updatedAt?: string
}

// GET /grn/summary/purchase-order/:purchaseOrderId — per-item ordered/received/damaged/pending figures
export interface GRNSummaryItem {
  itemId: string
  itemName: string
  unit: string
  orderedQuantity: number
  receivedQuantity: number
  damagedQuantity: number
  pendingQuantity: number
  unitPrice: number
  totalPrice: number
}

export interface GRNLineInput {
  purchaseOrderItemId: string
  receivedQuantity: number
  damagedQuantity: number
  remarks?: string
}

export interface GRNPayload {
  purchaseOrderId: string
  receivedBy: string
  receivedDate?: string
  remarks?: string
  items: GRNLineInput[]
}

// GRN can only be created for a PO in one of these statuses
export function canCreateGRNForPurchaseOrder(po: { status?: string } | null | undefined): boolean {
  const status = (po?.status || "").toUpperCase()
  return ["SENT", "APPROVED", "PARTIALLY_RECEIVED"].includes(status)
}

/**
 * Single source of truth for GRN data fetching/creation/update/delete/status-change,
 * shared by src/pages/grn/index.tsx and the embedded GRN section in
 * src/pages/purchase-orders/index.tsx so both stay in sync with the same backend
 * contract instead of maintaining two independent implementations.
 *
 * A purchase order can have multiple partial GRNs, each with its own independent
 * backend-owned `status` — this hook never derives status from item quantities.
 */
export function useGRN() {
  const [grns, setGrns] = useState<GRN[]>([])
  const [summary, setSummary] = useState<GRNSummaryItem[] | null>(null)
  const [loading, setLoading] = useState(false)

  const loadForPurchaseOrder = useCallback(async (purchaseOrderId: string) => {
    setLoading(true)
    try {
      const [grnRes, summaryRes]: any = await Promise.all([
        Request.get(`/v1/api/grn/purchase-order/${purchaseOrderId}`),
        Request.get(`/v1/api/grn/summary/purchase-order/${purchaseOrderId}`),
      ])
      const nextGrns: GRN[] = grnRes?.data || []
      const nextSummary: GRNSummaryItem[] = summaryRes?.data?.summary || []
      setGrns(nextGrns)
      setSummary(nextSummary)
      return { grns: nextGrns, summary: nextSummary }
    } finally {
      setLoading(false)
    }
  }, [])

  // GET /grn?status&projectId&purchaseOrderId — the global, filterable list
  // (mobile's GrnListScreen). Unlike loadForPurchaseOrder this never touches
  // `summary`, since a cross-PO list has no single aggregate to show.
  const loadAll = useCallback(
    async (filters?: { status?: string; projectId?: string; purchaseOrderId?: string }) => {
      setLoading(true)
      try {
        const params: Record<string, string> = {}
        if (filters?.status) params.status = filters.status
        if (filters?.projectId) params.projectId = filters.projectId
        if (filters?.purchaseOrderId) params.purchaseOrderId = filters.purchaseOrderId
        const res: any = await Request.get("/v1/api/grn", { params })
        const next: GRN[] = res?.data || []
        setGrns(next)
        return next
      } finally {
        setLoading(false)
      }
    },
    []
  )

  const clear = useCallback(() => {
    setGrns([])
    setSummary(null)
  }, [])

  const createGRN = useCallback(async (payload: GRNPayload) => {
    const res: any = await Request.post("/v1/api/grn", payload)
    return res?.data as GRN
  }, [])

  const updateGRN = useCallback(async (id: string, payload: GRNPayload) => {
    const res: any = await Request.put(`/v1/api/grn/${id}`, payload)
    return res?.data as GRN
  }, [])

  const deleteGRN = useCallback(async (id: string) => {
    await Request.delete(`/v1/api/grn/${id}`)
  }, [])

  const changeGRNStatus = useCallback(async (id: string, status: GRNStatus) => {
    const res: any = await Request.patch(`/v1/api/grn/${id}/status`, { status })
    return res?.data as GRN
  }, [])

  return {
    grns,
    summary,
    loading,
    loadForPurchaseOrder,
    loadAll,
    clear,
    createGRN,
    updateGRN,
    deleteGRN,
    changeGRNStatus,
  }
}

/**
 * Best-effort client-side check mirroring the backend rule that a line's
 * receivedQuantity + previously-received-for-that-item cannot exceed the PO
 * item's ordered quantity. `extraAllowanceByItemId` lets an edit of an existing
 * GRN add back that GRN's own prior contribution (already netted out of
 * `pendingQuantity` in the summary). The backend remains the source of truth —
 * this only provides a fast, clear error before round-tripping to the server.
 */
export function validateGRNLines(
  lines: Array<{ itemName?: string; purchaseOrderItemId: string; receivedQuantity: number; damagedQuantity: number }>,
  summary: GRNSummaryItem[] | null,
  extraAllowanceByItemId?: Map<string, number>
): string | null {
  if (lines.length === 0) {
    return "At least one item must have a non-zero received or damaged quantity"
  }
  for (const line of lines) {
    const label = line.itemName || "item"
    if ((line.receivedQuantity || 0) < 0 || (line.damagedQuantity || 0) < 0) {
      return `Quantities for "${label}" cannot be negative`
    }
    if ((line.damagedQuantity || 0) > (line.receivedQuantity || 0)) {
      return `Damaged quantity for "${label}" cannot exceed its received quantity`
    }
    const summaryItem = summary?.find((s) => s.itemId === line.purchaseOrderItemId)
    if (summaryItem) {
      const extra = extraAllowanceByItemId?.get(line.purchaseOrderItemId) || 0
      const maxReceivable = summaryItem.pendingQuantity + extra
      if ((line.receivedQuantity || 0) > maxReceivable) {
        return `Received quantity for "${label}" cannot exceed the pending quantity (${maxReceivable})`
      }
    }
  }
  return null
}

/**
 * Rows where both Received and Damaged are left at 0 are silently excluded
 * from the submitted payload — mirrors mobile's CreateGrnScreen (§3.1.2).
 * Callers should filter with this before both validating and submitting.
 */
export function getSubmittableGRNLines<T extends { receivedQuantity: number; damagedQuantity: number }>(
  lines: T[]
): T[] {
  return lines.filter((line) => (line.receivedQuantity || 0) > 0 || (line.damagedQuantity || 0) > 0)
}

/**
 * Received Date must fall within [-365, +1] days of today, matching
 * mobile's CreateGrnScreen validation (§3.1.2 / §3.6).
 */
export function isReceivedDateValid(date: moment.Moment | Date | string | null | undefined): boolean {
  if (!date) return false
  const m = moment(date)
  if (!m.isValid()) return false
  const diffDays = m.diff(moment().startOf("day"), "days")
  return diffDays <= 1 && diffDays >= -365
}
