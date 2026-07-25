/**
 * Status transition state-machines for the procurement pipeline (Material
 * Requests → Purchase Orders → GRN), mirroring the Flutter mobile admin
 * module exactly (see ADMIN_MODULE_SPEC.md §1.2 / §2.2 / §3.2).
 *
 * Each map is `currentStatus -> the set of statuses it may transition to`.
 * UI code should always render actions from these maps rather than letting
 * a user pick an arbitrary status, so the web portal can't drift into a
 * state the backend workflow doesn't support.
 */

export interface StatusTransition {
  /** The status this action transitions *to* */
  status: string
  /** Button label, matching the mobile action copy where one exists */
  label: string
  primary?: boolean
  danger?: boolean
  /**
   * Marks a transition that needs special handling before the PATCH is
   * fired (e.g. "whatsapp" for PO's Send to Vendor) instead of a plain
   * confirm-then-PATCH flow.
   */
  special?: string
  /**
   * Marks a transition gated by the stricter Admin/Super Admin check
   * rather than the module's general permission/role mutator gate
   * (only meaningful for Material Requests — Approve/Reject).
   */
  adminOnly?: boolean
}

// Material Request status workflow — §1.2.
// PENDING -> APPROVED | REJECTED is admin/super_admin only (Approve/Reject).
// APPROVED -> ORDERED, ORDERED -> DELIVERED, and ORDERED|REJECTED -> CANCELLED
// are available to anyone holding `update_material_requests`.
export const MR_TRANSITIONS: Record<string, StatusTransition[]> = {
  PENDING: [
    { status: "APPROVED", label: "Approve", primary: true, adminOnly: true },
    { status: "REJECTED", label: "Reject", danger: true, adminOnly: true },
  ],
  APPROVED: [{ status: "ORDERED", label: "Mark as Ordered", primary: true }],
  REJECTED: [{ status: "CANCELLED", label: "Cancel Request", danger: true }],
  ORDERED: [
    { status: "DELIVERED", label: "Mark as Delivered", primary: true },
    { status: "CANCELLED", label: "Cancel Request", danger: true },
  ],
  DELIVERED: [],
  CANCELLED: [],
}

// Purchase Order status workflow — §2.2. Every transition is role
// admin/super_admin only. There is no draft/pending stage: a PO is created
// directly APPROVED.
export const PO_TRANSITIONS: Record<string, StatusTransition[]> = {
  APPROVED: [
    { status: "SENT", label: "Send to Vendor", primary: true, special: "whatsapp" },
    { status: "CANCELLED", label: "Cancel", danger: true },
  ],
  SENT: [
    { status: "PARTIALLY_RECEIVED", label: "Mark Partially Received" },
    { status: "RECEIVED", label: "Mark as Received", primary: true },
    { status: "CANCELLED", label: "Cancel", danger: true },
  ],
  PARTIALLY_RECEIVED: [
    { status: "RECEIVED", label: "Mark as Received", primary: true },
    { status: "CANCELLED", label: "Cancel", danger: true },
  ],
  RECEIVED: [],
  CANCELLED: [],
}

// GRN status workflow — §3.2. Every transition is gated to the GRN mutator
// role set (admin/super_admin/accountant).
export const GRN_TRANSITIONS: Record<string, StatusTransition[]> = {
  PENDING: [
    { status: "PARTIALLY_RECEIVED", label: "Mark Partially Received" },
    { status: "COMPLETED", label: "Mark Completed", primary: true },
    { status: "REJECTED", label: "Reject", danger: true },
  ],
  PARTIALLY_RECEIVED: [
    { status: "COMPLETED", label: "Mark Completed", primary: true },
    { status: "REJECTED", label: "Reject", danger: true },
  ],
  COMPLETED: [],
  REJECTED: [],
}

export function getTransitions(
  map: Record<string, StatusTransition[]>,
  currentStatus?: string | null
): StatusTransition[] {
  return map[(currentStatus || "").toUpperCase()] || []
}
