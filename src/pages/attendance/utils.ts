/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Attendance % for a labour, counting only marked days.
 * Returns `null` when the labour has no marked days in the range.
 */
export const attendancePercent = (
  presentDays: number,
  absentDays: number
): number | null => {
  const marked = presentDays + absentDays
  if (marked <= 0) return null
  return Math.round((presentDays / marked) * 100)
}

const escapeCsvValue = (value: string | number | null | undefined): string => {
  const text = String(value ?? "")
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Builds a CSV from headers + rows and triggers a browser download. */
export const exportCsv = (
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void => {
  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvValue).join(","))
    .join("\n")
  // BOM so Excel opens the file as UTF-8 (₹, names with accents, etc.)
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export interface ApiErrorInfo {
  /** True for 401 — the caller should end the session and go to login. */
  unauthorized: boolean
  message: string
}

/** Maps an axios error to a readable message and flags expired sessions. */
export const resolveApiError = (err: any, fallback: string): ApiErrorInfo => {
  const status = err?.response?.status
  if (status === 401) {
    return { unauthorized: true, message: "Your session has expired. Please log in again." }
  }
  const serverMessage = err?.response?.data?.message
  if (typeof serverMessage === "string" && serverMessage.trim()) {
    return { unauthorized: false, message: serverMessage }
  }
  if (status >= 500) {
    return { unauthorized: false, message: "Something went wrong on the server. Please try again." }
  }
  if (err?.code === "ERR_NETWORK") {
    return { unauthorized: false, message: "Network error. Please check your connection." }
  }
  return { unauthorized: false, message: fallback }
}
