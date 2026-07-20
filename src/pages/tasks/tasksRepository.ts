/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request } from "../../utils/Request"
import { parseProgressReport, parseTask, type ProgressReport, type Task } from "./types"

/**
 * Read-only task progress API. Responses may come back raw or wrapped as
 * `{ data: ... }`, so both shapes are handled defensively.
 */

const unwrap = (res: any): any => (res && res.data !== undefined ? res.data : res)

const byDateDesc = (a: { date: string; createdAt: string }, b: { date: string; createdAt: string }) => {
  const dateOf = (value: string) => {
    const time = new Date(value).getTime()
    return Number.isNaN(time) ? 0 : time
  }
  return dateOf(b.date) - dateOf(a.date) || dateOf(b.createdAt) - dateOf(a.createdAt)
}

export const tasksRepository = {
  async listByProject(projectId: string): Promise<Task[]> {
    const res: any = await Request.get(`/v1/api/tasks/project/${projectId}`)
    const rows = unwrap(res)
    return (Array.isArray(rows) ? rows : []).map(parseTask)
  },

  async getById(taskId: string): Promise<Task | null> {
    const res: any = await Request.get(`/v1/api/tasks/${taskId}`)
    const raw = unwrap(res)
    return raw ? parseTask(raw) : null
  },

  async listProgressReports(taskId: string): Promise<ProgressReport[]> {
    const res: any = await Request.get(`/v1/api/tasks/${taskId}/progress-reports`)
    const rows = unwrap(res)
    return (Array.isArray(rows) ? rows : []).map(parseProgressReport).sort(byDateDesc)
  },
}
