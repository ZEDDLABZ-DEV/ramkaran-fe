import { useEffect, useState } from "react"
import { Empty, Select, Skeleton } from "antd"
import { FiChevronDown, FiRefreshCw } from "react-icons/fi"
import { getApiErrorMessage } from "../../utils/apiError"
import { useInventory, type InventoryItem } from "../../hooks/useInventory"
import { ErrorState } from "./ErrorState"

interface MaterialStockTabProps {
  items: InventoryItem[]
  itemsLoading: boolean
  /** Bumped by the parent after a successful Issue Material to trigger a refetch. */
  refreshToken: number
}

/**
 * Tab B — "By Material": pick a material from the catalogue, see its current
 * stock broken down per project. Sourced from GET /inventory/stock/material/:id.
 * There is no manual "add material" action — the catalogue is populated the
 * first time an item appears on a received GRN.
 */
export const MaterialStockTab = ({ items, itemsLoading, refreshToken }: MaterialStockTabProps) => {
  const [itemId, setItemId] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)
  const { materialStock, materialStockLoading, loadMaterialStock, clearMaterialStock } = useInventory()

  const fetchStock = async (id: string) => {
    setError(null)
    try {
      await loadMaterialStock(id)
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load material stock"))
    }
  }

  useEffect(() => {
    if (itemId) fetchStock(itemId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId, refreshToken])

  const handleChange = (value: string | undefined) => {
    setItemId(value || undefined)
    if (!value) {
      setError(null)
      clearMaterialStock()
    }
  }

  if (!itemsLoading && items.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Materials appear here automatically once a GRN is received."
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Select
        placeholder="Select a material..."
        value={itemId}
        onChange={handleChange}
        allowClear
        showSearch
        loading={itemsLoading}
        className="w-full max-w-sm"
        size="large"
        filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
        options={items.map((i) => ({ label: `${i.name} (${i.unit})`, value: i.id }))}
        suffixIcon={<FiChevronDown className="text-gray-400" />}
      />

      {!itemId ? (
        <div className="rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Select a material to view its stock." />
        </div>
      ) : materialStockLoading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <Skeleton active paragraph={{ rows: 5 }} />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => fetchStock(itemId)} />
      ) : !materialStock || materialStock.stock.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No inventory recorded." />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 p-4">
            <h4 className="text-sm font-semibold text-gray-900">
              {materialStock.inventoryItem?.name} stock by project
            </h4>
            <button
              onClick={() => fetchStock(itemId)}
              className="inline-flex items-center gap-1 text-sm font-medium text-violet-600 hover:text-violet-700"
            >
              <FiRefreshCw size={14} />
              Refresh
            </button>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3 text-right">Current Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {materialStock.stock.map((row) => (
                <tr key={row.projectId}>
                  <td className="px-4 py-3 text-gray-900">{row.projectName}</td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-900">
                    {row.currentStock} {materialStock.inventoryItem?.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
