/* eslint-disable @typescript-eslint/no-explicit-any */
import { Popconfirm, Tooltip } from "antd"
import type { StatusTransition } from "../../utils/workflow"

export interface StatusActionOption extends StatusTransition {
  disabled?: boolean
  disabledReason?: string
}

interface StatusActionButtonsProps {
  options: StatusActionOption[]
  updatingStatus?: string | null
  onTransition: (status: string) => void | Promise<void>
  /** Lets the caller fully take over rendering for a specific option (e.g. WhatsApp "Send to Vendor") */
  renderCustom?: (option: StatusActionOption) => React.ReactNode | undefined
  /** "small" renders compact text links (for tight table/list rows); "button" renders full buttons */
  variant?: "button" | "link"
  emptyText?: string
}

const buttonClass = (opt: StatusActionOption) => {
  if (opt.danger) {
    return "rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed"
  }
  if (opt.primary) {
    return "rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
  }
  return "rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
}

const linkClass = (opt: StatusActionOption) =>
  `text-sm font-medium disabled:opacity-30 disabled:cursor-not-allowed ${
    opt.danger ? "text-red-600 hover:text-red-700" : "text-violet-600 hover:text-violet-700"
  }`

/**
 * Renders confirm-gated status-transition actions from a workflow.ts map —
 * never a free "any status -> any status" control — matching the mobile
 * app's contextual action-button + confirm-dialog pattern (see
 * ADMIN_MODULE_SPEC.md §1.1.3/§2.2/§3.2).
 */
export const StatusActionButtons = ({
  options,
  updatingStatus,
  onTransition,
  renderCustom,
  variant = "button",
  emptyText,
}: StatusActionButtonsProps) => {
  if (options.length === 0) {
    return emptyText ? <span className="text-xs text-gray-400">{emptyText}</span> : null
  }

  return (
    <div className={`flex items-center ${variant === "link" ? "gap-4" : "gap-2"}`}>
      {options.map((opt) => {
        const custom = renderCustom?.(opt)
        if (custom !== undefined) return <span key={opt.status}>{custom}</span>

        const isLoading = updatingStatus === opt.status
        const disabled = !!opt.disabled || !!updatingStatus

        const trigger =
          variant === "link" ? (
            <button type="button" disabled={disabled} className={linkClass(opt)}>
              {isLoading ? "..." : opt.label}
            </button>
          ) : (
            <button type="button" disabled={disabled} className={buttonClass(opt)}>
              {isLoading ? "..." : opt.label}
            </button>
          )

        return (
          <Tooltip key={opt.status} title={opt.disabled ? opt.disabledReason : undefined}>
            <Popconfirm
              title={`${opt.label}?`}
              description="This action cannot be undone."
              onConfirm={() => onTransition(opt.status)}
              okText="Confirm"
              okButtonProps={{ danger: opt.danger }}
              disabled={disabled}
            >
              {trigger}
            </Popconfirm>
          </Tooltip>
        )
      })}
    </div>
  )
}
