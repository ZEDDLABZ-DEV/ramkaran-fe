/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request } from "../../utils/Request"
import {
  parseAttendanceReport,
  parseDailyAttendance,
  parseProjectOption,
  parseSalaryReport,
  parseShiftConfig,
  type AttendanceReportData,
  type DailyAttendance,
  type ProjectOption,
  type SalaryReportData,
  type ShiftConfig,
  type ShiftMap,
} from "./types"

const unwrap = (res: any): any => (res && res.data !== undefined ? res.data : res)

export const attendanceRepository = {
  async listProjects(): Promise<ProjectOption[]> {
    const res: any = await Request.get("/v1/api/projects/all")
    const rows = unwrap(res)
    return (Array.isArray(rows) ? rows : []).map(parseProjectOption)
  },

  async getShifts(): Promise<ShiftConfig[]> {
    const res: any = await Request.get("/v1/api/labour-attendance/shifts")
    const rows = unwrap(res)
    return (Array.isArray(rows) ? rows : []).map(parseShiftConfig)
  },

  /** Daily attendance for a project; `date` is YYYY-MM-DD, defaults to today on the backend. */
  async getDaily(projectId: string, date?: string): Promise<DailyAttendance> {
    const res: any = await Request.get(`/v1/api/labour-attendance/${projectId}`, {
      params: date ? { date } : {},
    })
    return parseDailyAttendance(unwrap(res))
  },

  /** Attendance report for an inclusive date range (YYYY-MM-DD). */
  async getReport(
    projectId: string,
    startDate: string,
    endDate: string
  ): Promise<AttendanceReportData> {
    const res: any = await Request.get(`/v1/api/labour-attendance/report/${projectId}`, {
      params: { startDate, endDate },
    })
    return parseAttendanceReport(unwrap(res))
  },

  /** Salary details for an inclusive date range (YYYY-MM-DD). */
  async getSalary(
    projectId: string,
    startDate: string,
    endDate: string
  ): Promise<SalaryReportData> {
    const res: any = await Request.get(`/v1/api/labour-attendance/salary/${projectId}`, {
      params: { startDate, endDate },
    })
    return parseSalaryReport(unwrap(res))
  },
}

export const buildShiftMap = (shifts: ShiftConfig[]): ShiftMap =>
  Object.fromEntries(shifts.map((s) => [s.type, s]))
