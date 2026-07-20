/* eslint-disable @typescript-eslint/no-explicit-any */

export type ShiftType = "DAY" | "EVENING" | "NIGHT" | "LATE_NIGHT"

export type AttendanceStatus = "PRESENT" | "ABSENT"

export interface ShiftConfig {
  type: ShiftType
  label: string
  timing: string
  hours: number
}

/** Shift metadata keyed by shift type, built from `GET /labour-attendance/shifts`. */
export type ShiftMap = Partial<Record<ShiftType, ShiftConfig>>

export interface ProjectOption {
  id: string
  name: string
}

export interface AttendanceLabour {
  id: string
  name: string
  phone?: string
  skills: string[]
  rateDayShift: number
  rateEveningShift: number
  rateNightShift: number
  rateLateNightShift: number
}

export interface AttendanceRecord {
  id: string
  projectId: string
  labourId: string
  date: string
  status: AttendanceStatus
  shifts: ShiftType[]
  overtimeHours: number
  absentReason?: string
  markedById?: string
}

export interface DailyAttendanceRow {
  labour: AttendanceLabour
  /** `null` when attendance hasn't been marked for this labour on the date. */
  attendance: AttendanceRecord | null
}

export interface DailyAttendance {
  labours: DailyAttendanceRow[]
}

export interface ReportDayRecord {
  date: string
  status: AttendanceStatus
  shifts: ShiftType[]
  overtimeHours: number
  absentReason?: string
}

export interface ReportLabourRow {
  labour: AttendanceLabour
  presentDays: number
  absentDays: number
  unmarkedDays: number
  records: ReportDayRecord[]
}

export interface AttendanceReportData {
  projectId: string
  startDate: string
  endDate: string
  totalDays: number
  labours: ReportLabourRow[]
}

export interface SalaryTotals {
  shiftEarnings: number
  overtimeEarnings: number
  grossSalary: number
  advancesDeducted: number
  netPayable: number
}

export interface SalaryLabourRow {
  labour: AttendanceLabour
  presentDays: number
  absentDays: number
  totalShifts: number
  shiftEarnings: number
  overtimeHours: number
  overtimeEarnings: number
  grossSalary: number
  advancesDeducted: number
  netPayable: number
}

export interface SalaryReportData {
  projectId: string
  startDate: string
  endDate: string
  totals: SalaryTotals
  labours: SalaryLabourRow[]
}

const parseId = (raw: any): string => String(raw?.id ?? raw?._id ?? "")

const parseNumber = (value: any): number => Number(value) || 0

const parseStatus = (raw: any): AttendanceStatus =>
  String(raw ?? "").toUpperCase() === "ABSENT" ? "ABSENT" : "PRESENT"

const SHIFT_TYPES: ShiftType[] = ["DAY", "EVENING", "NIGHT", "LATE_NIGHT"]

const parseShiftTypes = (raw: any): ShiftType[] =>
  (Array.isArray(raw) ? raw : [])
    .map((s: any) => String(s ?? "").toUpperCase())
    .filter((s: string): s is ShiftType => SHIFT_TYPES.includes(s as ShiftType))

const parseOptionalText = (raw: any): string | undefined =>
  typeof raw === "string" && raw.trim() ? raw : undefined

export const parseShiftConfig = (raw: any): ShiftConfig => ({
  type: (String(raw?.type ?? "").toUpperCase() as ShiftType) || "DAY",
  label: raw?.label ?? String(raw?.type ?? ""),
  timing: raw?.timing ?? "",
  hours: parseNumber(raw?.hours),
})

export const parseProjectOption = (raw: any): ProjectOption => ({
  id: parseId(raw),
  name: raw?.name ?? "Unnamed project",
})

export const parseAttendanceLabour = (raw: any): AttendanceLabour => ({
  id: parseId(raw),
  name: raw?.name ?? "Unnamed labour",
  phone: parseOptionalText(raw?.phone),
  skills: (Array.isArray(raw?.skills) ? raw.skills : []).filter(
    (s: any) => typeof s === "string" && s.trim()
  ),
  rateDayShift: parseNumber(raw?.rateDayShift),
  rateEveningShift: parseNumber(raw?.rateEveningShift),
  rateNightShift: parseNumber(raw?.rateNightShift),
  rateLateNightShift: parseNumber(raw?.rateLateNightShift),
})

export const parseAttendanceRecord = (raw: any): AttendanceRecord | null => {
  if (!raw || typeof raw !== "object") return null
  return {
    id: parseId(raw),
    projectId: raw?.projectId ?? "",
    labourId: raw?.labourId ?? "",
    date: raw?.date ?? "",
    status: parseStatus(raw?.status),
    shifts: parseShiftTypes(raw?.shifts),
    overtimeHours: parseNumber(raw?.overtimeHours),
    absentReason: parseOptionalText(raw?.absentReason),
    markedById: raw?.markedById ?? undefined,
  }
}

export const parseDailyAttendance = (raw: any): DailyAttendance => ({
  labours: (Array.isArray(raw?.labours) ? raw.labours : []).map((row: any) => ({
    labour: parseAttendanceLabour(row?.labour),
    attendance: parseAttendanceRecord(row?.attendance),
  })),
})

const parseReportDayRecord = (raw: any): ReportDayRecord => ({
  date: raw?.date ?? "",
  status: parseStatus(raw?.status),
  shifts: parseShiftTypes(raw?.shifts),
  overtimeHours: parseNumber(raw?.overtimeHours),
  absentReason: parseOptionalText(raw?.absentReason),
})

export const parseAttendanceReport = (raw: any): AttendanceReportData => ({
  projectId: raw?.projectId ?? "",
  startDate: raw?.startDate ?? "",
  endDate: raw?.endDate ?? "",
  totalDays: parseNumber(raw?.totalDays),
  labours: (Array.isArray(raw?.labours) ? raw.labours : []).map((row: any) => ({
    labour: parseAttendanceLabour(row?.labour),
    presentDays: parseNumber(row?.presentDays),
    absentDays: parseNumber(row?.absentDays),
    unmarkedDays: parseNumber(row?.unmarkedDays),
    records: (Array.isArray(row?.records) ? row.records : []).map(parseReportDayRecord),
  })),
})

const parseSalaryTotals = (raw: any): SalaryTotals => ({
  shiftEarnings: parseNumber(raw?.shiftEarnings),
  overtimeEarnings: parseNumber(raw?.overtimeEarnings),
  grossSalary: parseNumber(raw?.grossSalary),
  advancesDeducted: parseNumber(raw?.advancesDeducted),
  netPayable: parseNumber(raw?.netPayable),
})

export const parseSalaryReport = (raw: any): SalaryReportData => ({
  projectId: raw?.projectId ?? "",
  startDate: raw?.startDate ?? "",
  endDate: raw?.endDate ?? "",
  totals: parseSalaryTotals(raw?.totals),
  labours: (Array.isArray(raw?.labours) ? raw.labours : []).map((row: any) => ({
    labour: parseAttendanceLabour(row?.labour),
    presentDays: parseNumber(row?.presentDays),
    absentDays: parseNumber(row?.absentDays),
    totalShifts: parseNumber(row?.totalShifts),
    shiftEarnings: parseNumber(row?.shiftEarnings),
    overtimeHours: parseNumber(row?.overtimeHours),
    overtimeEarnings: parseNumber(row?.overtimeEarnings),
    grossSalary: parseNumber(row?.grossSalary),
    advancesDeducted: parseNumber(row?.advancesDeducted),
    netPayable: parseNumber(row?.netPayable),
  })),
})
