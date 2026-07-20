/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button, DatePicker, Empty, Select, Skeleton, Table, Tag } from "antd"
import dayjs, { type Dayjs } from "dayjs"
import { toast } from "react-hot-toast"
import { FiChevronDown, FiRefreshCw, FiUserCheck, FiUserX, FiHelpCircle } from "react-icons/fi"
import { TbCalendarCheck } from "react-icons/tb"
import { ParentLayout } from "../../layout/ParentLayout"
import { ErrorState } from "../../components/books-components"
import {
  SelectProjectPrompt,
  ShiftChips,
  StatCard,
  StatusBadge,
} from "../../components/attendance-components"
import { attendanceRepository, buildShiftMap } from "./attendanceRepository"
import { resolveApiError } from "./utils"
import type { DailyAttendanceRow, ProjectOption, ShiftMap } from "./types"

const disableFutureDates = (date: Dayjs) => date.isAfter(dayjs(), "day")

const Attendance = () => {
  const navigate = useNavigate()

  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [shiftMap, setShiftMap] = useState<ShiftMap>({})

  const [projectId, setProjectId] = useState<string | undefined>()
  const [date, setDate] = useState<Dayjs>(dayjs())

  const [rows, setRows] = useState<DailyAttendanceRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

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

  const fetchAttendance = async () => {
    if (!projectId) {
      setRows([])
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await attendanceRepository.getDaily(projectId, date.format("YYYY-MM-DD"))
      setRows(data.labours)
    } catch (err: any) {
      console.error(err)
      const info = resolveApiError(err, "Failed to load attendance")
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
    fetchAttendance()
  }, [projectId, date])

  const summary = useMemo(() => {
    let present = 0
    let absent = 0
    let unmarked = 0
    rows.forEach((row) => {
      if (!row.attendance) unmarked += 1
      else if (row.attendance.status === "PRESENT") present += 1
      else absent += 1
    })
    return { present, absent, unmarked }
  }, [rows])

  const columns = [
    {
      title: "Labour",
      key: "labour",
      render: (row: DailyAttendanceRow) => (
        <div>
          <p className="m-0 font-semibold text-gray-800">{row.labour.name}</p>
          {row.labour.phone && (
            <p className="m-0 text-xs text-gray-400">{row.labour.phone}</p>
          )}
        </div>
      ),
    },
    {
      title: "Skills",
      key: "skills",
      render: (row: DailyAttendanceRow) =>
        row.labour.skills.length ? (
          <div className="flex flex-wrap gap-1">
            {row.labour.skills.map((skill) => (
              <Tag key={skill} className="m-0!">
                {skill}
              </Tag>
            ))}
          </div>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
    {
      title: "Status",
      key: "status",
      width: 110,
      render: (row: DailyAttendanceRow) => <StatusBadge status={row.attendance?.status} />,
    },
    {
      title: "Shifts",
      key: "shifts",
      render: (row: DailyAttendanceRow) => (
        <ShiftChips shifts={row.attendance?.shifts ?? []} shiftMap={shiftMap} />
      ),
    },
    {
      title: "Overtime",
      key: "overtime",
      width: 110,
      render: (row: DailyAttendanceRow) =>
        row.attendance && row.attendance.overtimeHours > 0 ? (
          <span className="font-medium text-gray-800">{row.attendance.overtimeHours} hrs</span>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
    {
      title: "Absent Reason",
      key: "absentReason",
      render: (row: DailyAttendanceRow) =>
        row.attendance?.status === "ABSENT" && row.attendance.absentReason ? (
          <span className="text-gray-600">{row.attendance.absentReason}</span>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
  ]

  return (
    <ParentLayout title="View Attendance">
      <div className="flex flex-col gap-6">
        {/* Page header */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50">
                <TbCalendarCheck className="text-emerald-600" size={24} />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">View Attendance</h1>
                <p className="text-sm text-gray-500">
                  Daily attendance of labours for a project
                </p>
              </div>
            </div>
            <Button
              icon={<FiRefreshCw />}
              onClick={fetchAttendance}
              loading={loading}
              disabled={!projectId}
            >
              Refresh
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Select
              showSearch
              allowClear
              placeholder="Select project"
              value={projectId}
              onChange={setProjectId}
              loading={projectsLoading}
              options={projects.map((p) => ({ label: p.name, value: p.id }))}
              filterOption={(input, option) =>
                String(option?.label ?? "").toLowerCase().includes(input.toLowerCase())
              }
              className="w-full sm:w-64"
              suffixIcon={<FiChevronDown className="text-gray-400" />}
            />
            <DatePicker
              value={date}
              onChange={(value) => value && setDate(value)}
              disabledDate={disableFutureDates}
              allowClear={false}
              format="DD MMM YYYY"
              className="w-full sm:w-auto"
            />
          </div>
        </div>

        {/* Content */}
        {!projectId ? (
          <SelectProjectPrompt message="Choose a project above to view its daily attendance." />
        ) : error ? (
          <ErrorState message={error} onRetry={fetchAttendance} />
        ) : loading ? (
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
                  <Skeleton active paragraph={{ rows: 1 }} title={false} />
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
              <Skeleton active paragraph={{ rows: 6 }} />
            </div>
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white py-16">
            <Empty description="No labours found for this project" />
          </div>
        ) : (
          <>
            {/* Summary */}
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                icon={<FiUserCheck className="text-emerald-600" size={22} />}
                iconBg="bg-emerald-50"
                label="Present"
                value={summary.present}
              />
              <StatCard
                icon={<FiUserX className="text-red-500" size={22} />}
                iconBg="bg-red-50"
                label="Absent"
                value={summary.absent}
              />
              <StatCard
                icon={<FiHelpCircle className="text-gray-500" size={22} />}
                iconBg="bg-gray-100"
                label="Unmarked"
                value={summary.unmarked}
              />
            </div>

            {/* Desktop table */}
            <div className="hidden md:block">
              <Table
                dataSource={rows}
                columns={columns}
                rowKey={(row) => row.labour.id}
                pagination={false}
              />
            </div>

            {/* Mobile cards */}
            <div className="flex flex-col gap-3 md:hidden">
              {rows.map((row) => (
                <div
                  key={row.labour.id}
                  className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="m-0 font-semibold text-gray-800">{row.labour.name}</p>
                      {row.labour.phone && (
                        <p className="m-0 text-xs text-gray-400">{row.labour.phone}</p>
                      )}
                    </div>
                    <StatusBadge status={row.attendance?.status} />
                  </div>
                  {row.labour.skills.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {row.labour.skills.map((skill) => (
                        <Tag key={skill} className="m-0!">
                          {skill}
                        </Tag>
                      ))}
                    </div>
                  )}
                  {(row.attendance?.shifts.length ?? 0) > 0 && (
                    <div className="mt-2">
                      <ShiftChips shifts={row.attendance?.shifts ?? []} shiftMap={shiftMap} />
                    </div>
                  )}
                  {row.attendance && row.attendance.overtimeHours > 0 && (
                    <p className="m-0 mt-2 text-sm text-gray-600">
                      Overtime:{" "}
                      <span className="font-medium text-gray-800">
                        {row.attendance.overtimeHours} hrs
                      </span>
                    </p>
                  )}
                  {row.attendance?.status === "ABSENT" && row.attendance.absentReason && (
                    <p className="m-0 mt-2 text-sm text-gray-600">
                      Reason: {row.attendance.absentReason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </ParentLayout>
  )
}

export { Attendance }
