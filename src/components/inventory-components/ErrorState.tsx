import { FiAlertCircle, FiRefreshCw } from "react-icons/fi"

interface ErrorStateProps {
  message: string
  onRetry: () => void
}

/**
 * Standalone error+retry block for the Inventory tabs. Mirrors the shape of
 * src/components/books-components/shared.tsx ErrorState without importing
 * that module's books-only formatINR dependency.
 */
export const ErrorState = ({ message, onRetry }: ErrorStateProps) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-center">
    <FiAlertCircle className="mb-3 text-red-400" size={40} />
    <h3 className="text-base font-semibold text-gray-900">{message}</h3>
    <button
      onClick={onRetry}
      className="mt-4 inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
    >
      <FiRefreshCw size={14} />
      Retry
    </button>
  </div>
)
