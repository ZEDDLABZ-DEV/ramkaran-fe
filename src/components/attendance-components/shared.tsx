import type { ReactNode } from "react"
import { Tag, Tooltip } from "antd"
import { FiCalendar } from "react-icons/fi"
import type { AttendanceStatus, ShiftMap, ShiftType } from "../../pages/attendance/types"

/** Chip color per shift type (antd Tag palette). */
const SHIFT_TAG_COLORS: Record<ShiftType, string> = {
  DAY: "gold",
  EVENING: "blue",
  NIGHT: "purple",
  LATE_NIGHT: "magenta",
}

const STATUS_CONFIG: Record<AttendanceStatus, { color: string; label: string }> = {
  PRESENT: { color: "green", label: "Present" },
  ABSENT: { color: "red", label: "Absent" },
}

interface StatusBadgeProps {
  /** `null`/`undefined` renders the grey "Unmarked" badge. */
  status?: AttendanceStatus | null
}

export const StatusBadge = ({ status }: StatusBadgeProps) => {
  if (!status) {
    return <Tag className="m-0!">Unmarked</Tag>
  }
  const config = STATUS_CONFIG[status]
  return (
    <Tag color={config.color} className="m-0!">
      {config.label}
    </Tag>
  )
}

interface ShiftChipsProps {
  shifts: ShiftType[]
  /** From `GET /labour-attendance/shifts`; used for labels and timing tooltips. */
  shiftMap: ShiftMap
}

export const ShiftChips = ({ shifts, shiftMap }: ShiftChipsProps) => {
  if (!shifts.length) return <span className="text-gray-400">—</span>
  return (
    <div className="flex flex-wrap gap-1">
      {shifts.map((shift) => {
        const config = shiftMap[shift]
        const chip = (
          <Tag key={shift} color={SHIFT_TAG_COLORS[shift]} className="m-0!">
            {config?.label ?? shift}
          </Tag>
        )
        return config?.timing ? (
          <Tooltip key={shift} title={config.timing}>
            {chip}
          </Tooltip>
        ) : (
          chip
        )
      })}
    </div>
  )
}

interface StatCardProps {
  icon: ReactNode
  iconBg: string
  label: string
  value: ReactNode
  sub?: string
  /** Emphasized card (e.g. Net Payable). */
  highlight?: boolean
}

export const StatCard = ({ icon, iconBg, label, value, sub, highlight }: StatCardProps) => (
  <div
    className={`flex items-center gap-4 rounded-xl border p-5 shadow-sm ${
      highlight ? "border-emerald-200 bg-emerald-50/60" : "border-gray-100 bg-white"
    }`}
  >
    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
      {icon}
    </div>
    <div className="min-w-0">
      <p className="m-0 mb-0.5 text-xs font-medium uppercase tracking-wide text-gray-400">
        {label}
      </p>
      <p
        className={`m-0 truncate text-xl font-bold ${
          highlight ? "text-emerald-700" : "text-gray-800"
        }`}
      >
        {value}
      </p>
      {sub && <p className="m-0 mt-0.5 text-xs text-gray-400">{sub}</p>}
    </div>
  </div>
)

interface SelectProjectPromptProps {
  message: string
}

/** Shown before a project is selected on the attendance screens. */
export const SelectProjectPrompt = ({ message }: SelectProjectPromptProps) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-center">
    <FiCalendar className="mb-4 text-gray-300" size={48} />
    <h3 className="text-lg font-semibold text-gray-900">Select a project</h3>
    <p className="mt-1 text-sm text-gray-500">{message}</p>
  </div>
)
