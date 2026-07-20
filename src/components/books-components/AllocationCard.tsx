import { useState } from "react"
import { Progress, Empty } from "antd"
import { FiCalendar, FiChevronDown, FiChevronUp, FiFileText } from "react-icons/fi"
import type { FundAllocation } from "../../pages/books/types"
import { formatDate, formatINR } from "../../pages/books/utils"

interface AllocationCardProps {
  allocation: FundAllocation
}

export const AllocationCard = ({ allocation }: AllocationCardProps) => {
  const [expanded, setExpanded] = useState(false)

  const isClosed = allocation.status === "CLOSED"
  const utilization =
    allocation.amount > 0
      ? Math.min(Math.max(Math.round((allocation.totalSpent / allocation.amount) * 100), 0), 100)
      : 0
  const remainingNegative = allocation.remaining < 0

  return (
    <article className="rounded-xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-5 text-left"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-800 text-sm font-semibold text-white">
              {allocation.supervisor.name?.charAt(0)?.toUpperCase() || "?"}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-gray-900">
                  {allocation.supervisor.name || "Unknown supervisor"}
                </h3>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    isClosed ? "bg-gray-100 text-gray-600" : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {allocation.status}
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
                <FiCalendar size={12} />
                {formatDate(allocation.date)}
              </p>
            </div>
          </div>
          <span className="mt-1 text-gray-400">
            {expanded ? <FiChevronUp size={18} /> : <FiChevronDown size={18} />}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400">Allocated</p>
            <p className="mt-0.5 text-sm font-semibold text-gray-800">
              {formatINR(allocation.amount)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400">Spent</p>
            <p className="mt-0.5 text-sm font-semibold text-gray-800">
              {formatINR(allocation.totalSpent)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400">Remaining</p>
            <p
              className={`mt-0.5 text-sm font-semibold ${
                remainingNegative ? "text-red-500" : "text-emerald-600"
              }`}
            >
              {formatINR(allocation.remaining)}
            </p>
          </div>
        </div>

        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-xs text-gray-500">
            <span>Utilization</span>
            <span className="font-semibold text-gray-700">{utilization}%</span>
          </div>
          <Progress
            percent={utilization}
            showInfo={false}
            size="small"
            strokeColor={isClosed ? "#10B981" : utilization >= 90 ? "#EF4444" : utilization >= 60 ? "#F59E0B" : "#3B82F6"}
          />
        </div>
      </button>

      {expanded && (
        <div className="border-t border-gray-100 px-5 py-4">
          {allocation.description && (
            <div className="mb-4 flex items-start gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600">
              <FiFileText size={14} className="mt-0.5 shrink-0 text-gray-400" />
              <span>{allocation.description}</span>
            </div>
          )}
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Linked Expenses
          </p>
          {allocation.expenses.length === 0 ? (
            <Empty
              description="No expenses recorded against this allocation yet"
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          ) : (
            <ul className="divide-y divide-gray-100">
              {allocation.expenses.map((expense) => (
                <li key={expense.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-800">
                      {expense.category || "Uncategorised"}
                      {expense.description && (
                        <span className="font-normal text-gray-500"> • {expense.description}</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-400">{formatDate(expense.date)}</p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-red-500">
                    – {formatINR(expense.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  )
}
