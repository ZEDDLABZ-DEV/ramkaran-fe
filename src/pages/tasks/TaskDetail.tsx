/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { Button, Skeleton, Spin } from "antd"
import dayjs from "dayjs"
import { ParentLayout } from "../../layout/ParentLayout"
import { Request } from "../../utils/Request"
import { ErrorState } from "../../components/books-components"
import { ProgressReportCard, TaskProgressBar } from "../../components/task-components"
import { tasksRepository } from "./tasksRepository"
import type { ProgressReport, Task } from "./types"
import {
  FiArrowLeft,
  FiCalendar,
  FiClock,
  FiFileText,
  FiFolder,
  FiUser,
} from "react-icons/fi"

const STATUS_META: Record<string, { label: string; color: string; bgColor: string; dotColor: string }> = {
  NOTSTARTED: { label: "Pending", color: "text-amber-700", bgColor: "bg-amber-50", dotColor: "bg-amber-500" },
  PENDING: { label: "Pending", color: "text-amber-700", bgColor: "bg-amber-50", dotColor: "bg-amber-500" },
  INPROGRESS: { label: "In Progress", color: "text-blue-700", bgColor: "bg-blue-50", dotColor: "bg-blue-500" },
  COMPLETED: { label: "Completed", color: "text-emerald-700", bgColor: "bg-emerald-50", dotColor: "bg-emerald-500" },
}

const PRIORITY_META: Record<string, { label: string; color: string; bgColor: string }> = {
  HIGH: { label: "High Priority", color: "text-red-700", bgColor: "bg-red-50" },
  MEDIUM: { label: "Medium Priority", color: "text-amber-700", bgColor: "bg-amber-50" },
  LOW: { label: "Low Priority", color: "text-emerald-700", bgColor: "bg-emerald-50" },
}

const formatDate = (date?: string) =>
  date && dayjs(date).isValid() ? dayjs(date).format("MMM D, YYYY") : "-"

const TaskDetail = () => {
  const { taskId = "" } = useParams()
  const navigate = useNavigate()

  const [task, setTask] = useState<Task | null>(null)
  const [projectName, setProjectName] = useState("")
  const [taskLoading, setTaskLoading] = useState(true)
  const [taskError, setTaskError] = useState(false)

  const [reports, setReports] = useState<ProgressReport[]>([])
  const [reportsLoading, setReportsLoading] = useState(true)
  const [reportsError, setReportsError] = useState<string | null>(null)

  const fetchTask = async () => {
    setTaskLoading(true)
    setTaskError(false)
    try {
      const fetched = await tasksRepository.getById(taskId)
      setTask(fetched)
      if (fetched?.project?.name) {
        setProjectName(fetched.project.name)
      } else if (fetched?.projectId) {
        // Task payload may only carry projectId — resolve the name separately.
        try {
          const res: any = await Request.get("/v1/api/projects/all")
          const found = (res?.data ?? []).find(
            (p: any) => String(p.id ?? p._id) === String(fetched.projectId)
          )
          setProjectName(found?.name ?? "")
        } catch {
          setProjectName("")
        }
      }
    } catch (err) {
      console.error(err)
      setTaskError(true)
    } finally {
      setTaskLoading(false)
    }
  }

  const fetchReports = async () => {
    setReportsLoading(true)
    setReportsError(null)
    try {
      setReports(await tasksRepository.listProgressReports(taskId))
    } catch (err: any) {
      console.error(err)
      const status = err?.response?.status
      const backendMessage = err?.response?.data?.message
      setReportsError(
        status === 403
          ? backendMessage || "You don't have permission to view progress reports for this task."
          : backendMessage || "Failed to load progress reports"
      )
    } finally {
      setReportsLoading(false)
    }
  }

  useEffect(() => {
    if (!taskId) return
    fetchTask()
    fetchReports()
  }, [taskId])

  const statusMeta = task ? STATUS_META[task.status?.toUpperCase()] ?? STATUS_META.PENDING : null
  const priorityMeta = task?.priority ? PRIORITY_META[task.priority.toUpperCase()] : null

  return (
    <ParentLayout title="Tasks">
      {/* Back + Header */}
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => navigate("/tasks")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-700"
        >
          <FiArrowLeft size={16} />
        </button>
        <div>
          <h1 className="m-0 text-lg font-semibold text-gray-900">{task?.name || "Task Details"}</h1>
          <p className="m-0 text-xs text-gray-500">Supervisor-reported progress</p>
        </div>
      </div>

      {taskLoading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <Skeleton active paragraph={{ rows: 4 }} />
        </div>
      ) : taskError ? (
        <ErrorState message="Failed to load task details" onRetry={fetchTask} />
      ) : !task ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-center">
          <h3 className="text-lg font-semibold text-gray-900">Task not found</h3>
          <p className="mt-1 text-sm text-gray-500">
            The task you're looking for doesn't exist or you don't have access.
          </p>
          <Button className="mt-4" onClick={() => navigate("/tasks")}>
            Back to Tasks
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Summary Card */}
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              {statusMeta && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${statusMeta.bgColor} ${statusMeta.color}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotColor}`} />
                  {statusMeta.label}
                </span>
              )}
              {priorityMeta && (
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${priorityMeta.bgColor} ${priorityMeta.color}`}
                >
                  {priorityMeta.label}
                </span>
              )}
            </div>

            {/* Name + description */}
            <h2 className="m-0 mt-4 text-2xl font-bold text-gray-900">{task.name}</h2>
            {task.description && (
              <p className="m-0 mt-1.5 text-sm leading-relaxed text-gray-600">{task.description}</p>
            )}

            {/* Completion (read-only, reported by supervisor) */}
            <div className="mt-6">
              <TaskProgressBar progress={task.taskProgress} label="Completion" size="md" />
            </div>

            {/* Divider + details grid */}
            <div className="mt-6 border-t border-gray-100 pt-5">
              <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                <DetailItem
                  icon={<FiFolder size={16} className="text-indigo-500" />}
                  iconBg="bg-indigo-50"
                  label="Project"
                  value={projectName || "-"}
                />
                <DetailItem
                  icon={<FiUser size={16} className="text-violet-500" />}
                  iconBg="bg-violet-50"
                  label="Supervisor"
                  value={task.assignedTo?.name || "-"}
                />
                <DetailItem
                  icon={<FiCalendar size={16} className="text-blue-500" />}
                  iconBg="bg-blue-50"
                  label="Due Date"
                  value={formatDate(task.dueDate)}
                />
                <DetailItem
                  icon={<FiClock size={16} className="text-amber-500" />}
                  iconBg="bg-amber-50"
                  label="Estimated Hours"
                  value={task.estimatedHours != null ? `${task.estimatedHours} hrs` : "-"}
                />
              </div>
            </div>
          </div>

          {/* Daily Progress Reports */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <h3 className="m-0 text-base font-semibold text-gray-800">Daily Progress Reports</h3>
              {!reportsLoading && !reportsError && (
                <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-600">
                  {reports.length}
                </span>
              )}
            </div>

            {reportsLoading ? (
              <div className="flex items-center justify-center rounded-xl border border-gray-200 bg-white py-16">
                <Spin size="large" />
              </div>
            ) : reportsError ? (
              <ErrorState message={reportsError} onRetry={fetchReports} />
            ) : reports.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-center">
                <FiFileText size={36} className="mb-3 text-gray-300" />
                <p className="m-0 text-sm font-medium text-gray-500">
                  No progress reports from supervisor yet
                </p>
                <p className="m-0 mt-1 text-xs text-gray-400">
                  Daily reports submitted from the mobile app will appear here
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {reports.map((report) => (
                  <ProgressReportCard key={report.id} report={report} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </ParentLayout>
  )
}

const DetailItem = ({
  icon,
  iconBg,
  label,
  value,
}: {
  icon: React.ReactNode
  iconBg: string
  label: string
  value: string
}) => (
  <div className="flex items-center gap-3">
    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
      {icon}
    </div>
    <div className="min-w-0">
      <p className="m-0 text-xs font-medium uppercase tracking-wide text-gray-400">{label}</p>
      <p className="m-0 mt-0.5 truncate text-sm font-semibold text-gray-800">{value}</p>
    </div>
  </div>
)

export { TaskDetail }
