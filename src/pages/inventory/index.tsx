/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/exhaustive-deps */
import { useContext, useEffect, useState } from "react"
import { Empty, Tabs } from "antd"
import { FiLock, FiPackage, FiPlus } from "react-icons/fi"
import { ParentLayout } from "../../layout/ParentLayout"
import { Request } from "../../utils/Request"
import { AuthContext } from "../../context/AuthContext"
import { canIssueInventory, canViewInventory } from "../../utils/roles"
import { useInventory } from "../../hooks/useInventory"
import { ProjectStockTab, type ProjectOption } from "../../components/inventory-components/ProjectStockTab"
import { MaterialStockTab } from "../../components/inventory-components/MaterialStockTab"
import { StockLedgerTab } from "../../components/inventory-components/StockLedgerTab"
import { IssueMaterialModal } from "../../components/inventory-components/IssueMaterialModal"

/**
 * Inventory home — three read-only views (Project Stock / By Material /
 * Stock Ledger) over stock that the backend maintains automatically from
 * received GRNs and material issues. There is no create/request/approval
 * workflow here; the only mutation is "Issue Material" (role-gated below).
 */
const Inventory = () => {
  const { user } = useContext(AuthContext) as any
  const hasToken = !!localStorage.getItem("token")
  const canView = canViewInventory(user)
  const canIssue = canIssueInventory(user)

  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [issueModalOpen, setIssueModalOpen] = useState(false)
  // Bumped after a successful Issue Material so the active stock/ledger tab refetches.
  const [refreshToken, setRefreshToken] = useState(0)

  const { items, itemsLoading, loadItems } = useInventory()

  const loadProjects = async () => {
    setProjectsLoading(true)
    try {
      const res: any = await Request.get("/v1/api/projects/all")
      setProjects(res?.data || [])
    } catch (error) {
      console.log(error)
    } finally {
      setProjectsLoading(false)
    }
  }

  useEffect(() => {
    if (!hasToken || !canView) return
    loadProjects()
    loadItems()
  }, [])

  if (!hasToken) {
    return (
      <ParentLayout title="Inventory">
        <div className="rounded-xl border border-gray-200 bg-white py-24 shadow-sm">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <span className="text-gray-600">Please login to continue.</span>
            }
          />
        </div>
      </ParentLayout>
    )
  }

  if (!canView) {
    return (
      <ParentLayout title="Inventory">
        <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-24 text-center shadow-sm">
          <FiLock className="mb-3 text-gray-300" size={40} />
          <h3 className="text-base font-semibold text-gray-900">Access denied</h3>
          <p className="mt-1 text-sm text-gray-500">You don't have permission to view Inventory.</p>
        </div>
      </ParentLayout>
    )
  }

  return (
    <ParentLayout title="Inventory">
      <div className="flex flex-col gap-6">
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50">
                <FiPackage className="text-indigo-600" size={24} />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Inventory</h1>
                <p className="text-sm text-gray-500">
                  Stock updates automatically from received GRNs and issued material
                </p>
              </div>
            </div>

            {canIssue && (
              <button
                onClick={() => setIssueModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
              >
                <FiPlus size={16} />
                Issue Material
              </button>
            )}
          </div>
        </div>

        <Tabs
          defaultActiveKey="project-stock"
          items={[
            {
              key: "project-stock",
              label: "Project Stock",
              children: (
                <ProjectStockTab projects={projects} projectsLoading={projectsLoading} refreshToken={refreshToken} />
              ),
            },
            {
              key: "by-material",
              label: "By Material",
              children: <MaterialStockTab items={items} itemsLoading={itemsLoading} refreshToken={refreshToken} />,
            },
            {
              key: "stock-ledger",
              label: "Stock Ledger",
              children: <StockLedgerTab projects={projects} items={items} refreshToken={refreshToken} />,
            },
          ]}
        />
      </div>

      {canIssue && (
        <IssueMaterialModal
          open={issueModalOpen}
          onClose={() => setIssueModalOpen(false)}
          projects={projects}
          items={items}
          onSuccess={() => {
            setIssueModalOpen(false)
            setRefreshToken((t) => t + 1)
          }}
        />
      )}
    </ParentLayout>
  )
}

export { Inventory }
