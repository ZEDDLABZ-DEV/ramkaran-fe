/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useState } from "react"
import { Request } from "../utils/Request"

// Material catalogue entry — created automatically by the backend the first time
// it appears on a GRN. The frontend never creates one directly (no "add item").
export interface InventoryItem {
  id: string
  name: string
  unit: string
  createdAt?: string
  updatedAt?: string
}

export interface ProjectStockRow {
  inventoryItemId: string
  name: string
  unit: string
  currentStock: number
}

export interface ProjectStockResult {
  project: { id: string; name: string; projectId?: string }
  stock: ProjectStockRow[]
}

export interface MaterialStockRow {
  projectId: string
  projectName: string
  currentStock: number
}

export interface MaterialStockResult {
  inventoryItem: { id: string; name: string; unit: string }
  stock: MaterialStockRow[]
}

export type InventoryMovementType = "IN" | "OUT"

export interface InventoryMovement {
  id: string
  inventoryItemId: string
  projectId: string
  type: InventoryMovementType
  quantity: number
  unit: string
  referenceType?: string
  referenceId?: string
  notes?: string
  createdById?: string
  createdAt?: string
  inventoryItem?: { id: string; name: string; unit: string }
  project?: { id: string; name: string; projectId?: string }
}

export interface MovementFilters {
  projectId?: string
  inventoryItemId?: string
  type?: InventoryMovementType
}

export interface IssueMaterialPayload {
  projectId: string
  inventoryItemId: string
  quantity: number
  notes?: string
}

/**
 * The Request interceptor already unwraps the axios envelope (returns
 * response.data), but the inventory endpoints may still hand back either the
 * bare payload (array/object) or a further `{ data: ... }` wrapper — mirrors
 * the mobile client's defensive parsing. Never assume one shape.
 */
function unwrapBody<T>(res: any): T {
  if (res && typeof res === "object" && !Array.isArray(res) && "data" in res) {
    return res.data as T
  }
  return res as T
}

/**
 * Data access for the Inventory module (src/pages/inventory). Inventory has no
 * create/approval workflow of its own — stock is populated/decremented
 * server-side by GRN receipt and material issue, so this hook only exposes
 * reads plus the single "issue" mutation. Mirrors the useGRN/useUnits shape:
 * owns loading state per resource, exposes plain async methods, never toasts.
 */
export function useInventory() {
  const [items, setItems] = useState<InventoryItem[]>([])
  const [itemsLoading, setItemsLoading] = useState(false)

  const [projectStock, setProjectStock] = useState<ProjectStockResult | null>(null)
  const [projectStockLoading, setProjectStockLoading] = useState(false)

  const [materialStock, setMaterialStock] = useState<MaterialStockResult | null>(null)
  const [materialStockLoading, setMaterialStockLoading] = useState(false)

  const [movements, setMovements] = useState<InventoryMovement[]>([])
  const [movementsLoading, setMovementsLoading] = useState(false)

  const loadItems = useCallback(async () => {
    setItemsLoading(true)
    try {
      const res: any = await Request.get("/v1/api/inventory/items")
      const next = unwrapBody<InventoryItem[]>(res) || []
      setItems(next)
      return next
    } finally {
      setItemsLoading(false)
    }
  }, [])

  const loadProjectStock = useCallback(async (projectId: string) => {
    setProjectStockLoading(true)
    try {
      const res: any = await Request.get(`/v1/api/inventory/stock/project/${projectId}`)
      const next = unwrapBody<ProjectStockResult>(res)
      setProjectStock(next)
      return next
    } finally {
      setProjectStockLoading(false)
    }
  }, [])

  const clearProjectStock = useCallback(() => setProjectStock(null), [])

  const loadMaterialStock = useCallback(async (inventoryItemId: string) => {
    setMaterialStockLoading(true)
    try {
      const res: any = await Request.get(`/v1/api/inventory/stock/material/${inventoryItemId}`)
      const next = unwrapBody<MaterialStockResult>(res)
      setMaterialStock(next)
      return next
    } finally {
      setMaterialStockLoading(false)
    }
  }, [])

  const clearMaterialStock = useCallback(() => setMaterialStock(null), [])

  // GET /inventory/movements?projectId&inventoryItemId&type — newest first, all filters optional
  const loadMovements = useCallback(async (filters?: MovementFilters) => {
    setMovementsLoading(true)
    try {
      const params: Record<string, string> = {}
      if (filters?.projectId) params.projectId = filters.projectId
      if (filters?.inventoryItemId) params.inventoryItemId = filters.inventoryItemId
      if (filters?.type) params.type = filters.type
      const res: any = await Request.get("/v1/api/inventory/movements", { params })
      const next = unwrapBody<InventoryMovement[]>(res) || []
      setMovements(next)
      return next
    } finally {
      setMovementsLoading(false)
    }
  }, [])

  // Records an OUT movement. The server is the source of truth for whether
  // enough stock exists — it may reject with a specific message (e.g.
  // "Insufficient stock") that the caller should surface verbatim.
  const issueMaterial = useCallback(async (payload: IssueMaterialPayload) => {
    const res: any = await Request.post("/v1/api/inventory/issue", payload)
    return unwrapBody<InventoryMovement>(res)
  }, [])

  return {
    items,
    itemsLoading,
    loadItems,
    projectStock,
    projectStockLoading,
    loadProjectStock,
    clearProjectStock,
    materialStock,
    materialStockLoading,
    loadMaterialStock,
    clearMaterialStock,
    movements,
    movementsLoading,
    loadMovements,
    issueMaterial,
  }
}
