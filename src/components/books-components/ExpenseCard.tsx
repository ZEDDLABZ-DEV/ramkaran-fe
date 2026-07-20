import { Popconfirm } from "antd"
import { FiCreditCard, FiTrash2, FiUser } from "react-icons/fi"
import type { AdminProjectExpense } from "../../pages/books/types"
import { formatDate, formatINR } from "../../pages/books/utils"

interface ExpenseCardProps {
  expense: AdminProjectExpense
  onDelete: (expenseId: string) => void
  deleting?: boolean
}

export const ExpenseCard = ({ expense, onDelete, deleting }: ExpenseCardProps) => (
  <article className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50">
          <FiCreditCard size={20} className="text-rose-600" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-gray-900">{expense.notes}</h3>
          <p className="mt-0.5 text-xs text-gray-500">{formatDate(expense.date)}</p>
          {expense.createdByName && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-gray-500">
              <FiUser size={12} className="shrink-0 text-gray-400" />
              Recorded by {expense.createdByName}
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="text-base font-bold text-rose-600">{formatINR(expense.amount)}</span>
        <Popconfirm
          title="Are you sure you want to delete this expense?"
          okText="Delete"
          okButtonProps={{ danger: true, loading: deleting }}
          onConfirm={() => onDelete(expense.id)}
        >
          <button
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
            aria-label="Delete expense"
            disabled={deleting}
          >
            <FiTrash2 size={15} />
          </button>
        </Popconfirm>
      </div>
    </div>
  </article>
)
