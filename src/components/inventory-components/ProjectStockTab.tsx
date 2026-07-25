import { useEffect, useState } from "react"
import { Empty, Select, Skeleton } from "antd"
import { FiChevronDown, FiRefreshCw } from "react-icons/fi"
import { getApiErrorMessage } from "../../utils/apiError"
import { useInventory } from "../../hooks/useInventory"
import { ErrorState } from "./ErrorState"

export interface ProjectOption {
  id: string
  name: string
}

interface ProjectStockTabProps {
  projects: ProjectOption[]
  projectsLoading?: boolean
  /** Bumped by the parent after a successful Issue Material to trigger a refetch. */
  refreshToken: number
}

/**
 * Tab A — "Project Stock": pick a project, see every material currently in
 * stock there. Sourced from GET /inventory/stock/project/:projectId, which is
 * always fully derived server-side from received GRNs minus issued material.
 */
export const ProjectStockTab = ({ projects, projectsLoading, refreshToken }: ProjectStockTabProps) => {
  const [projectId, setProjectId] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)
  const { projectStock, projectStockLoading, loadProjectStock, clearProjectStock } = useInventory()

  const fetchStock = async (id: string) => {
    setError(null)
    try {
      await loadProjectStock(id)
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load project stock"))
    }
  }

  useEffect(() => {
    if (projectId) fetchStock(projectId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, refreshToken])

  const handleChange = (value: string | undefined) => {
    setProjectId(value || undefined)
    if (!value) {
      setError(null)
      clearProjectStock()
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Select
        placeholder="Select a project..."
        value={projectId}
        onChange={handleChange}
        allowClear
        showSearch
        loading={projectsLoading}
        className="w-full max-w-sm"
        size="large"
        filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
        options={projects.map((p) => ({ label: p.name, value: p.id }))}
        suffixIcon={<FiChevronDown className="text-gray-400" />}
      />

      {!projectId ? (
        <div className="rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Select a project to view its stock." />
        </div>
      ) : projectStockLoading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <Skeleton active paragraph={{ rows: 5 }} />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => fetchStock(projectId)} />
      ) : !projectStock || projectStock.stock.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No inventory recorded." />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 p-4">
            <h4 className="text-sm font-semibold text-gray-900">
              Stock at {projectStock.project?.name || "this project"}
            </h4>
            <button
              onClick={() => fetchStock(projectId)}
              className="inline-flex items-center gap-1 text-sm font-medium text-violet-600 hover:text-violet-700"
            >
              <FiRefreshCw size={14} />
              Refresh
            </button>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Material</th>
                <th className="px-4 py-3">Unit</th>
                <th className="px-4 py-3 text-right">Current Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {projectStock.stock.map((row) => (
                <tr key={row.inventoryItemId}>
                  <td className="px-4 py-3 text-gray-900">{row.name}</td>
                  <td className="px-4 py-3 text-gray-600">{row.unit}</td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-900">
                    {row.currentStock} {row.unit}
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
