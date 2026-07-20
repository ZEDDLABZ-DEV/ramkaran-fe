/* eslint-disable @typescript-eslint/no-explicit-any */

export type TaskPriority = "LOW" | "MEDIUM" | "HIGH"
export type TaskStatus = "NOTSTARTED" | "INPROGRESS" | "COMPLETED"

export interface TaskUserRef {
  id: string
  name: string
  email?: string
}

export interface TaskProjectRef {
  id: string
  name: string
}

export interface Task {
  id: string
  name: string
  description?: string
  projectId: string
  project?: TaskProjectRef
  assignedToId?: string
  assignedTo?: TaskUserRef
  dueDate?: string
  priority?: string
  status: string
  /** Supervisor-reported completion, always clamped to 0-100. */
  taskProgress: number
  estimatedHours?: number
  createdAt?: string
  updatedAt?: string
}

/** Supervisor's daily progress report, submitted from the mobile app. */
export interface ProgressReport {
  id: string
  taskId: string
  date: string
  description: string
  hoursWorked: number
  issues?: string
  images: string[]
  reportedById: string
  createdAt: string
}

const parseId = (raw: any): string => String(raw?.id ?? raw?._id ?? "")

/** Clamp any raw progress value to an integer between 0 and 100 (0 if missing/invalid). */
export const clampProgress = (value: any): number => {
  const num = Number(value)
  if (Number.isNaN(num)) return 0
  return Math.min(100, Math.max(0, Math.round(num)))
}

const parseUserRef = (raw: any): TaskUserRef | undefined => {
  if (!raw) return undefined
  if (typeof raw === "string") return { id: raw, name: "" }
  return {
    id: parseId(raw),
    name: raw.name ?? "",
    email: raw.email ?? undefined,
  }
}

const parseProjectRef = (raw: any): TaskProjectRef | undefined => {
  if (!raw) return undefined
  if (typeof raw === "string") return { id: raw, name: "" }
  return { id: parseId(raw), name: raw.name ?? "" }
}

export const parseTask = (raw: any): Task => {
  const assignedTo = parseUserRef(raw?.assignedTo)
  const project = parseProjectRef(raw?.project)
  const estimatedHours = Number(raw?.estimatedHours)

  return {
    id: parseId(raw),
    name: raw?.name ?? "",
    description: raw?.description ?? undefined,
    projectId: raw?.projectId ?? project?.id ?? "",
    project,
    assignedToId: raw?.assignedToId ?? assignedTo?.id,
    assignedTo,
    dueDate: raw?.dueDate ?? undefined,
    priority: raw?.priority ?? undefined,
    status: raw?.status ?? "NOTSTARTED",
    taskProgress: clampProgress(raw?.taskProgress),
    estimatedHours: Number.isFinite(estimatedHours) && estimatedHours > 0 ? estimatedHours : undefined,
    createdAt: raw?.createdAt ?? undefined,
    updatedAt: raw?.updatedAt ?? undefined,
  }
}

export const parseProgressReport = (raw: any): ProgressReport => ({
  id: parseId(raw),
  taskId: raw?.taskId ?? "",
  date: raw?.date ?? "",
  description: raw?.description ?? "",
  hoursWorked: Number(raw?.hoursWorked) || 0,
  issues: typeof raw?.issues === "string" && raw.issues.trim() ? raw.issues : undefined,
  images: Array.isArray(raw?.images) ? raw.images.filter((img: any) => typeof img === "string" && img) : [],
  reportedById: raw?.reportedById ?? "",
  createdAt: raw?.createdAt ?? "",
})
