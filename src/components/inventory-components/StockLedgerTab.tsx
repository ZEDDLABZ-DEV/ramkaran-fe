import { useEffect, useState } from "react"
import { Empty, Select, Skeleton } from "antd"
import moment from "moment"
import { FiArrowDownCircle, FiArrowUpCircle, FiRefreshCw } from "react-icons/fi"
import { getApiErrorMessage } from "../../utils/apiError"
import { useInventory, type InventoryItem, type InventoryMovementType } from "../../hooks/useInventory"
import { ErrorState } from "./ErrorState"
import type { ProjectOption } from "./ProjectStockTab"

interface StockLedgerTabProps {
  projects: ProjectOption[]
  items: InventoryItem[]
  /** Bumped by the parent after a successful Issue Material to trigger a refetch. */
  refreshToken: number
}

const TYPE_OPTIONS: { label: string; value: InventoryMovementType | "" }[] = [
  { label: "All Types", value: "" },
  { label: "IN", value: "IN" },
  { label: "OUT", value: "OUT" },
]

/**
 * Tab C — "Stock Ledger": the full movement history (GET /inventory/movements),
 * newest first. All three filters are optional and re-fetch immediately on
 * change — there is intentionally no "Apply" button.
 */
export const StockLedgerTab = ({ projects, items, refreshToken }: StockLedgerTabProps) => {
  const [projectId, setProjectId] = useState<string>("")
  const [type, setType] = useState<InventoryMovementType | "">("")
  const [itemId, setItemId] = useState<string>("")
  const [error, setError] = useState<string | null>(null)

  const { movements, movementsLoading, loadMovements } = useInventory()

  const fetchMovements = async () => {
    setError(null)
    try {
      await loadMovements({
        projectId: projectId || undefined,
        inventoryItemId: itemId || undefined,
        type: type || undefined,
      })
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load stock ledger"))
    }
  }

  useEffect(() => {
    fetchMovements()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, type, itemId, refreshToken])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          placeholder="All Projects"
          value={projectId || undefined}
          onChange={(v) => setProjectId(v || "")}
          allowClear
          showSearch
          className="w-56"
          filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
          options={projects.map((p) => ({ label: p.name, value: p.id }))}
        />
        <Select value={type} onChange={(v) => setType(v)} className="w-36" options={TYPE_OPTIONS} />
        <Select
          placeholder="All Materials"
          value={itemId || undefined}
          onChange={(v) => setItemId(v || "")}
          allowClear
          showSearch
          className="w-64"
          filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
          options={items.map((i) => ({ label: `${i.name} (${i.unit})`, value: i.id }))}
        />
        <button
          onClick={fetchMovements}
          className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-violet-600 hover:text-violet-700"
        >
          <FiRefreshCw size={14} />
          Refresh
        </button>
      </div>

      {movementsLoading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <Skeleton active paragraph={{ rows: 6 }} />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchMovements} />
      ) : movements.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No movements found." />
        </div>
      ) : (
        <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white shadow-sm">
          {movements.map((m) => (
            <div key={m.id} className="flex items-start justify-between gap-4 p-4">
              <div className="flex items-start gap-3">
                {m.type === "IN" ? (
                  <FiArrowDownCircle className="mt-0.5 shrink-0 text-emerald-500" size={20} />
                ) : (
                  <FiArrowUpCircle className="mt-0.5 shrink-0 text-red-500" size={20} />
                )}
                <div>
                  <p className="m-0 text-sm font-medium text-gray-900">
                    {m.inventoryItem?.name || "—"} · {m.project?.name || "—"}
                  </p>
                  <p className="m-0 text-xs text-gray-500">
                    {m.createdAt ? moment(m.createdAt).format("DD MMM YYYY, hh:mm A") : "—"}
                    {m.referenceType && (
                      <>
                        {" · "}
                        {m.referenceType}
                        {m.referenceId ? ` #${m.referenceId}` : ""}
                      </>
                    )}
                  </p>
                  {m.notes && <p className="m-0 mt-1 text-xs text-gray-400">{m.notes}</p>}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                    m.type === "IN" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                  }`}
                >
                  {m.type}
                </span>
                <span className="text-sm font-semibold text-gray-900">
                  {m.quantity} {m.unit}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
