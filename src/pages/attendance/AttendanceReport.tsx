/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button, Empty, Skeleton, Table } from "antd"
import dayjs from "dayjs"
import { toast } from "react-hot-toast"
import {
  FiCalendar,
  FiClock,
  FiDownload,
  FiPercent,
  FiRefreshCw,
  FiUserCheck,
  FiUserX,
  FiChevronDown,
  FiChevronUp,
} from "react-icons/fi"
import { TbReportAnalytics } from "react-icons/tb"
import { ParentLayout } from "../../layout/ParentLayout"
import { ErrorState } from "../../components/books-components"
import { getProgressMeta } from "../../components/task-components"
import {
  ProjectRangeFilterBar,
  SelectProjectPrompt,
  ShiftChips,
  StatCard,
  StatusBadge,
  type DateRange,
} from "../../components/attendance-components"
import { formatDate } from "../books/utils"
import { attendanceRepository, buildShiftMap } from "./attendanceRepository"
import { attendancePercent, exportCsv, resolveApiError } from "./utils"
import type {
  AttendanceReportData,
  ProjectOption,
  ReportDayRecord,
  ReportLabourRow,
  ShiftMap,
} from "./types"

/** Compact attendance % bar for table cells and mobile cards. */
const AttendancePercentBar = ({ percent }: { percent: number | null }) => {
  if (percent == null) return <span className="text-gray-400">—</span>
  const meta = getProgressMeta(percent)
  return (
    <div className="flex w-full min-w-24 items-center gap-2">
      <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200">
        <div
          className={`absolute left-0 top-0 h-full rounded-full ${meta.barColor}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className={`text-xs font-bold ${meta.textColor}`}>{percent}%</span>
    </div>
  )
}

const totalOvertimeOf = (row: ReportLabourRow): number =>
  row.records.reduce((sum, record) => sum + record.overtimeHours, 0)

const AttendanceReport = () => {
  const navigate = useNavigate()

  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [shiftMap, setShiftMap] = useState<ShiftMap>({})

  const [projectId, setProjectId] = useState<string | undefined>()
  const [range, setRange] = useState<DateRange | null>([dayjs().startOf("month"), dayjs()])

  const [report, setReport] = useState<AttendanceReportData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedIds, setExpandedIds] = useState<string[]>([])

  const handleUnauthorized = (message: string) => {
    toast.error(message)
    localStorage.clear()
    navigate("/login")
  }

  const fetchOptions = async () => {
    setProjectsLoading(true)
    try {
      const [projectList, shifts] = await Promise.all([
        attendanceRepository.listProjects(),
        attendanceRepository.getShifts(),
      ])
      setProjects(projectList)
      setShiftMap(buildShiftMap(shifts))
    } catch (err: any) {
      console.error(err)
      const info = resolveApiError(err, "Failed to load projects")
      if (info.unauthorized) return handleUnauthorized(info.message)
      toast.error(info.message)
    } finally {
      setProjectsLoading(false)
    }
  }

  const fetchReport = async () => {
    if (!projectId || !range) {
      setReport(null)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await attendanceRepository.getReport(
        projectId,
        range[0].format("YYYY-MM-DD"),
        range[1].format("YYYY-MM-DD")
      )
      setReport(data)
      setExpandedIds([])
    } catch (err: any) {
      console.error(err)
      const info = resolveApiError(err, "Failed to load attendance report")
      if (info.unauthorized) return handleUnauthorized(info.message)
      setError(info.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOptions()
  }, [])

  useEffect(() => {
    fetchReport()
  }, [projectId, range])

  const summary = useMemo(() => {
    if (!report) return null
    const totalPresent = report.labours.reduce((sum, l) => sum + l.presentDays, 0)
    const totalAbsent = report.labours.reduce((sum, l) => sum + l.absentDays, 0)
    const totalOvertime = report.labours.reduce((sum, l) => sum + totalOvertimeOf(l), 0)
    const percents = report.labours
      .map((l) => attendancePercent(l.presentDays, l.absentDays))
      .filter((p): p is number => p != null)
    const avgAttendance = percents.length
      ? Math.round(percents.reduce((sum, p) => sum + p, 0) / percents.length)
      : null
    return { totalPresent, totalAbsent, totalOvertime, avgAttendance }
  }, [report])

  const handleExport = () => {
    if (!report || !range) return
    const projectName = projects.find((p) => p.id === projectId)?.name ?? "project"
    exportCsv(
      `attendance-report-${projectName}-${range[0].format("YYYY-MM-DD")}-to-${range[1].format("YYYY-MM-DD")}.csv`,
      [
        "Labour",
        "Phone",
        "Present Days",
        "Absent Days",
        "Unmarked Days",
        "Attendance %",
        "Overtime Hours",
      ],
      report.labours.map((row) => {
        const percent = attendancePercent(row.presentDays, row.absentDays)
        return [
          row.labour.name,
          row.labour.phone ?? "",
          row.presentDays,
          row.absentDays,
          row.unmarkedDays,
          percent == null ? "" : percent,
          totalOvertimeOf(row),
        ]
      })
    )
  }

  const recordColumns = [
    {
      title: "Date",
      key: "date",
      width: 130,
      render: (record: ReportDayRecord) => formatDate(record.date),
    },
    {
      title: "Status",
      key: "status",
      width: 110,
      render: (record: ReportDayRecord) => <StatusBadge status={record.status} />,
    },
    {
      title: "Shifts",
      key: "shifts",
      render: (record: ReportDayRecord) => (
        <ShiftChips shifts={record.shifts} shiftMap={shiftMap} />
      ),
    },
    {
      title: "Overtime",
      key: "overtime",
      width: 110,
      render: (record: ReportDayRecord) =>
        record.overtimeHours > 0 ? (
          <span className="font-medium text-gray-800">{record.overtimeHours} hrs</span>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
    {
      title: "Absent Reason",
      key: "absentReason",
      render: (record: ReportDayRecord) =>
        record.status === "ABSENT" && record.absentReason ? (
          <span className="text-gray-600">{record.absentReason}</span>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
  ]

  const columns = [
    {
      title: "Labour",
      key: "labour",
      render: (row: ReportLabourRow) => (
        <div>
          <p className="m-0 font-semibold text-gray-800">{row.labour.name}</p>
          {row.labour.phone && (
            <p className="m-0 text-xs text-gray-400">{row.labour.phone}</p>
          )}
        </div>
      ),
    },
    {
      title: "Present",
      key: "present",
      width: 100,
      render: (row: ReportLabourRow) => (
        <span className="font-medium text-emerald-600">{row.presentDays}</span>
      ),
    },
    {
      title: "Absent",
      key: "absent",
      width: 100,
      render: (row: ReportLabourRow) => (
        <span className="font-medium text-red-500">{row.absentDays}</span>
      ),
    },
    {
      title: "Unmarked",
      key: "unmarked",
      width: 100,
      render: (row: ReportLabourRow) => (
        <span className="text-gray-500">{row.unmarkedDays}</span>
      ),
    },
    {
      title: "Attendance",
      key: "attendance",
      width: 180,
      render: (row: ReportLabourRow) => (
        <AttendancePercentBar percent={attendancePercent(row.presentDays, row.absentDays)} />
      ),
    },
    {
      title: "Total OT",
      key: "overtime",
      width: 110,
      render: (row: ReportLabourRow) => {
        const total = totalOvertimeOf(row)
        return total > 0 ? (
          <span className="font-medium text-gray-800">{total} hrs</span>
        ) : (
          <span className="text-gray-400">—</span>
        )
      },
    },
  ]

  const toggleExpanded = (labourId: string) =>
    setExpandedIds((ids) =>
      ids.includes(labourId) ? ids.filter((id) => id !== labourId) : [...ids, labourId]
    )

  return (
    <ParentLayout title="Attendance Report">
      <div className="flex flex-col gap-6">
        {/* Page header */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50">
                <TbReportAnalytics className="text-blue-600" size={24} />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Attendance Report</h1>
                <p className="text-sm text-gray-500">
                  Labour-wise attendance summary for a date range
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                icon={<FiRefreshCw />}
                onClick={fetchReport}
                loading={loading}
                disabled={!projectId || !range}
              >
                Refresh
              </Button>
              <Button
                icon={<FiDownload />}
                onClick={handleExport}
                disabled={!report || report.labours.length === 0}
              >
                Export CSV
              </Button>
            </div>
          </div>
        </div>

        {/* Filters */}
        <ProjectRangeFilterBar
          projects={projects}
          projectsLoading={projectsLoading}
          projectId={projectId}
          onProjectChange={setProjectId}
          range={range}
          onRangeChange={setRange}
        />

        {/* Content */}
        {!projectId ? (
          <SelectProjectPrompt message="Choose a project and date range above to view the attendance report." />
        ) : error ? (
          <ErrorState message={error} onRetry={fetchReport} />
        ) : loading ? (
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
                  <Skeleton active paragraph={{ rows: 1 }} title={false} />
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
              <Skeleton active paragraph={{ rows: 6 }} />
            </div>
          </div>
        ) : !report || report.labours.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white py-16">
            <Empty description="No attendance data for this project and date range" />
          </div>
        ) : (
          <>
            {/* Summary */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <StatCard
                icon={<FiCalendar className="text-indigo-600" size={22} />}
                iconBg="bg-indigo-50"
                label="Total Days"
                value={report.totalDays}
              />
              <StatCard
                icon={<FiUserCheck className="text-emerald-600" size={22} />}
                iconBg="bg-emerald-50"
                label="Present Days"
                value={summary?.totalPresent ?? 0}
              />
              <StatCard
                icon={<FiUserX className="text-red-500" size={22} />}
                iconBg="bg-red-50"
                label="Absent Days"
                value={summary?.totalAbsent ?? 0}
              />
              <StatCard
                icon={<FiClock className="text-amber-600" size={22} />}
                iconBg="bg-amber-50"
                label="Overtime Hours"
                value={summary?.totalOvertime ?? 0}
              />
              <StatCard
                icon={<FiPercent className="text-blue-600" size={22} />}
                iconBg="bg-blue-50"
                label="Avg Attendance"
                value={summary?.avgAttendance == null ? "—" : `${summary.avgAttendance}%`}
              />
            </div>

            {/* Desktop table with expandable day-wise records */}
            <div className="hidden md:block">
              <Table
                dataSource={report.labours}
                columns={columns}
                rowKey={(row) => row.labour.id}
                pagination={false}
                expandable={{
                  expandedRowRender: (row: ReportLabourRow) => (
                    <Table
                      dataSource={row.records}
                      columns={recordColumns}
                      rowKey={(record) => record.date}
                      pagination={false}
                      size="small"
                      locale={{ emptyText: "No day-wise records" }}
                    />
                  ),
                }}
              />
            </div>

            {/* Mobile cards */}
            <div className="flex flex-col gap-3 md:hidden">
              {report.labours.map((row) => {
                const expanded = expandedIds.includes(row.labour.id)
                const totalOvertime = totalOvertimeOf(row)
                return (
                  <div
                    key={row.labour.id}
                    className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
                  >
                    <button
                      onClick={() => toggleExpanded(row.labour.id)}
                      className="flex w-full items-start justify-between gap-3 text-left"
                    >
                      <div>
                        <p className="m-0 font-semibold text-gray-800">{row.labour.name}</p>
                        {row.labour.phone && (
                          <p className="m-0 text-xs text-gray-400">{row.labour.phone}</p>
                        )}
                      </div>
                      {expanded ? (
                        <FiChevronUp className="mt-1 shrink-0 text-gray-400" />
                      ) : (
                        <FiChevronDown className="mt-1 shrink-0 text-gray-400" />
                      )}
                    </button>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-emerald-50 py-2">
                        <p className="m-0 text-base font-bold text-emerald-600">
                          {row.presentDays}
                        </p>
                        <p className="m-0 text-[11px] uppercase tracking-wide text-gray-400">
                          Present
                        </p>
                      </div>
                      <div className="rounded-lg bg-red-50 py-2">
                        <p className="m-0 text-base font-bold text-red-500">{row.absentDays}</p>
                        <p className="m-0 text-[11px] uppercase tracking-wide text-gray-400">
                          Absent
                        </p>
                      </div>
                      <div className="rounded-lg bg-gray-50 py-2">
                        <p className="m-0 text-base font-bold text-gray-600">
                          {row.unmarkedDays}
                        </p>
                        <p className="m-0 text-[11px] uppercase tracking-wide text-gray-400">
                          Unmarked
                        </p>
                      </div>
                    </div>
                    <div className="mt-3">
                      <AttendancePercentBar
                        percent={attendancePercent(row.presentDays, row.absentDays)}
                      />
                    </div>
                    {totalOvertime > 0 && (
                      <p className="m-0 mt-2 text-sm text-gray-600">
                        Total overtime:{" "}
                        <span className="font-medium text-gray-800">{totalOvertime} hrs</span>
                      </p>
                    )}
                    {expanded && (
                      <div className="mt-3 flex flex-col gap-2 border-t border-gray-100 pt-3">
                        {row.records.length === 0 ? (
                          <p className="m-0 text-sm text-gray-400">No day-wise records</p>
                        ) : (
                          row.records.map((record) => (
                            <div
                              key={record.date}
                              className="rounded-lg border border-gray-100 bg-gray-50/60 p-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-medium text-gray-700">
                                  {formatDate(record.date)}
                                </span>
                                <StatusBadge status={record.status} />
                              </div>
                              {record.shifts.length > 0 && (
                                <div className="mt-2">
                                  <ShiftChips shifts={record.shifts} shiftMap={shiftMap} />
                                </div>
                              )}
                              {record.overtimeHours > 0 && (
                                <p className="m-0 mt-1.5 text-xs text-gray-600">
                                  Overtime: {record.overtimeHours} hrs
                                </p>
                              )}
                              {record.status === "ABSENT" && record.absentReason && (
                                <p className="m-0 mt-1.5 text-xs text-gray-600">
                                  Reason: {record.absentReason}
                                </p>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
    </ParentLayout>
  )
}

export { AttendanceReport }
