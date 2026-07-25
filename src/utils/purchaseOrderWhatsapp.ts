/* eslint-disable @typescript-eslint/no-explicit-any */
import moment from "moment"

/**
 * Web equivalent of
 * lib/features/purchase_orders/presentation/utils/purchase_order_whatsapp.dart
 * — builds the same pre-filled WhatsApp message and opens a `wa.me` deep
 * link (works identically in a browser). The admin still has to tap Send
 * inside WhatsApp; there is no silent/automated send.
 */

export interface WhatsAppPOItem {
  itemName: string
  quantity: number
  unit: string
  unitPrice?: number
}

export interface WhatsAppPOInput {
  id: string
  poNumber?: string
  projectName?: string
  expectedDelivery?: string
  items: WhatsAppPOItem[]
}

const formatCurrency = (value: number) => `Rs. ${value.toLocaleString("en-IN")}`

export function buildSendToVendorMessage(po: WhatsAppPOInput): string {
  const lines: string[] = []
  lines.push("*R.K Associates*")
  lines.push(`Purchase Order: ${po.poNumber || `PO-${po.id.slice(0, 8)}`}`)
  if (po.projectName) lines.push(`Project: ${po.projectName}`)
  lines.push("")
  lines.push("Items:")
  po.items.forEach((item, idx) => {
    const hasRate = !!item.unitPrice && item.unitPrice > 0
    const rateSuffix = hasRate
      ? ` @ ${formatCurrency(item.unitPrice as number)}/${item.unit} = ${formatCurrency(
          item.quantity * (item.unitPrice as number)
        )}`
      : ""
    lines.push(`${idx + 1}. ${item.itemName} — ${item.quantity} ${item.unit}${rateSuffix}`)
  })
  if (po.expectedDelivery) {
    lines.push("")
    lines.push(`Expected Delivery: ${moment(po.expectedDelivery).format("MMM DD, YYYY")}`)
  }
  lines.push("")
  lines.push("Please confirm receipt of this order.")
  return lines.join("\n")
}

export function extractPhoneDigits(phone?: string | null): string {
  return (phone || "").replace(/\D/g, "")
}

/**
 * Opens a pre-filled WhatsApp chat for the vendor. Returns false (and opens
 * nothing) when no phone number is available, so the caller can block the
 * PATCH .../status call and surface a toast instead.
 */
export function openSendToVendorWhatsApp(po: WhatsAppPOInput, phone?: string | null): boolean {
  const digits = extractPhoneDigits(phone)
  if (!digits) return false
  const message = buildSendToVendorMessage(po)
  const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
  const opened = window.open(url, "_blank")
  return !!opened
}
