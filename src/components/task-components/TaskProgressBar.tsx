import { clampProgress } from "../../pages/tasks/types"

/** 0% = amber (not started), 1-99% = blue (in progress), 100% = green (done). */
export const getProgressMeta = (progress: number) => {
  if (progress >= 100) return { barColor: "bg-emerald-500", textColor: "text-emerald-600" }
  if (progress > 0) return { barColor: "bg-blue-500", textColor: "text-blue-600" }
  return { barColor: "bg-amber-500", textColor: "text-amber-600" }
}

interface TaskProgressBarProps {
  progress: number
  label?: string
  /** Larger text + thicker bar for the detail page. */
  size?: "sm" | "md"
}

/** Read-only supervisor-reported completion bar. */
export const TaskProgressBar = ({ progress, label = "Progress", size = "sm" }: TaskProgressBarProps) => {
  const value = clampProgress(progress)
  const meta = getProgressMeta(value)
  const isMd = size === "md"

  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-center justify-between">
        <span
          className={`font-medium text-gray-500 ${isMd ? "text-sm" : "text-xs uppercase tracking-wide"}`}
        >
          {label}
        </span>
        <span className={`font-bold ${meta.textColor} ${isMd ? "text-base" : "text-xs"}`}>
          {value}%
        </span>
      </div>
      <div className={`relative w-full overflow-hidden rounded-full bg-gray-200 ${isMd ? "h-2.5" : "h-1.5"}`}>
        <div
          className={`absolute left-0 top-0 h-full rounded-full transition-all duration-500 ${meta.barColor}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  )
}
