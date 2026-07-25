/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useState } from "react"
import { Request } from "../utils/Request"

export type UnitStatus = "ACTIVE" | "INACTIVE"
export type UnitStatusFilter = UnitStatus | "ALL"

export interface Unit {
  id: string
  name: string
  status: UnitStatus
  createdById: string | null
  createdAt: string
  updatedAt: string
}

let activeUnitsCache: Unit[] | null = null
let activeUnitsRequest: Promise<Unit[]> | null = null

/**
 * Shared cache for the read-only "active units" list consumed by UnitSelect
 * dropdowns across Material Request / Purchase Order item rows, so rendering
 * many item rows in one form doesn't fire one GET /units request per row.
 * Admin mutations on the Units management screen call invalidateActiveUnitsCache()
 * so subsequently-opened dropdowns pick up the change.
 */
export async function fetchActiveUnits(): Promise<Unit[]> {
  if (activeUnitsCache) return activeUnitsCache
  if (activeUnitsRequest) return activeUnitsRequest
  activeUnitsRequest = Request.get("/v1/api/units")
    .then((res: any) => {
      activeUnitsCache = res?.data || []
      return activeUnitsCache as Unit[]
    })
    .finally(() => {
      activeUnitsRequest = null
    })
  return activeUnitsRequest
}

export function invalidateActiveUnitsCache() {
  activeUnitsCache = null
}

/**
 * Data access for the Units of Measurement admin screen
 * (src/pages/units/index.tsx). Mirrors the useGRN hook shape: owns
 * loading state, exposes plain async CRUD methods, and never toasts —
 * the calling page decides how to surface success/error.
 */
export function useUnits() {
  const [units, setUnits] = useState<Unit[]>([])
  const [loading, setLoading] = useState(false)

  const loadUnits = useCallback(async (status: UnitStatusFilter = "ALL") => {
    setLoading(true)
    try {
      const res: any = await Request.get("/v1/api/units", { params: { status } })
      const next: Unit[] = res?.data || []
      setUnits(next)
      return next
    } finally {
      setLoading(false)
    }
  }, [])

  const createUnit = useCallback(async (name: string) => {
    const res: any = await Request.post("/v1/api/units", { name })
    return res?.data as Unit
  }, [])

  const renameUnit = useCallback(async (id: string, name: string) => {
    const res: any = await Request.put(`/v1/api/units/${id}`, { name })
    return res?.data as Unit
  }, [])

  const changeUnitStatus = useCallback(async (id: string, status: UnitStatus) => {
    const res: any = await Request.patch(`/v1/api/units/${id}/status`, { status })
    return res?.data as Unit
  }, [])

  const deleteUnit = useCallback(async (id: string) => {
    await Request.delete(`/v1/api/units/${id}`)
  }, [])

  return {
    units,
    loading,
    loadUnits,
    createUnit,
    renameUnit,
    changeUnitStatus,
    deleteUnit,
  }
}
