import { FiArrowDownCircle, FiFileText, FiRepeat, FiCheckCircle } from "react-icons/fi"
import type { ClientPayment } from "../../pages/books/types"
import { PAYMENT_TYPE_LABELS } from "../../pages/books/types"
import { formatDate, formatINR } from "../../pages/books/utils"

const TYPE_META = {
  ADVANCE: { icon: FiArrowDownCircle, color: "text-blue-600", bg: "bg-blue-50" },
  RUNNING_BILL: { icon: FiRepeat, color: "text-amber-600", bg: "bg-amber-50" },
  FINAL_BILL: { icon: FiCheckCircle, color: "text-emerald-600", bg: "bg-emerald-50" },
} as const

interface PaymentCardProps {
  payment: ClientPayment
}

export const PaymentCard = ({ payment }: PaymentCardProps) => {
  const meta = TYPE_META[payment.type]
  const Icon = meta.icon

  return (
    <article className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.bg}`}>
            <Icon size={20} className={meta.color} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-gray-900">
              {PAYMENT_TYPE_LABELS[payment.type]}
            </h3>
            <p className="mt-0.5 text-xs text-gray-500">
              {formatDate(payment.date)}
              {payment.referenceNumber && (
                <span> • Ref: {payment.referenceNumber}</span>
              )}
            </p>
            {payment.notes && (
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-gray-500">
                <FiFileText size={12} className="mt-0.5 shrink-0 text-gray-400" />
                {payment.notes}
              </p>
            )}
          </div>
        </div>
        <span className="shrink-0 text-base font-bold text-emerald-600">
          {formatINR(payment.amount)}
        </span>
      </div>
    </article>
  )
}
