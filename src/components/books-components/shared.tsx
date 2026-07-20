import type { ReactNode } from "react"
import { Button } from "antd"
import { FiAlertCircle, FiRefreshCw } from "react-icons/fi"
import { formatINR } from "../../pages/books/utils"

interface KpiCardProps {
  icon: ReactNode
  iconBg: string
  label: string
  value: number
  /** Value is rendered red when negative. */
  negativeAsError?: boolean
  /** Colors positive values green and negative red (for profit figures). */
  signColored?: boolean
}

export const KpiCard = ({ icon, iconBg, label, value, negativeAsError, signColored }: KpiCardProps) => {
  let valueColor = "text-gray-800"
  if (signColored) valueColor = value < 0 ? "text-red-500" : "text-emerald-600"
  else if (negativeAsError && value < 0) valueColor = "text-red-500"

  return (
    <div className="flex items-center gap-4 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="m-0 mb-0.5 text-xs font-medium uppercase tracking-wide text-gray-400">
          {label}
        </p>
        <p className={`m-0 truncate text-xl font-bold ${valueColor}`}>{formatINR(value)}</p>
      </div>
    </div>
  )
}

interface StatStripProps {
  items: Array<{ label: string; value: number; negativeAsError?: boolean }>
}

export const StatStrip = ({ items }: StatStripProps) => (
  <div className="grid grid-cols-1 divide-y divide-gray-100 rounded-xl border border-gray-100 bg-gray-50/60 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
    {items.map((item) => (
      <div key={item.label} className="px-5 py-3.5">
        <p className="m-0 text-xs font-medium uppercase tracking-wide text-gray-400">{item.label}</p>
        <p
          className={`m-0 mt-0.5 text-lg font-bold ${
            item.negativeAsError && item.value < 0 ? "text-red-500" : "text-gray-800"
          }`}
        >
          {formatINR(item.value)}
        </p>
      </div>
    ))}
  </div>
)

interface ErrorStateProps {
  message: string
  onRetry: () => void
}

export const ErrorState = ({ message, onRetry }: ErrorStateProps) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-center">
    <FiAlertCircle className="mb-3 text-red-400" size={40} />
    <h3 className="text-base font-semibold text-gray-900">{message}</h3>
    <Button className="mt-4" icon={<FiRefreshCw />} onClick={onRetry}>
      Retry
    </Button>
  </div>
)
