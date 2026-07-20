/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button, Drawer, Empty, Skeleton, Table } from "antd"
import dayjs from "dayjs"
import { toast } from "react-hot-toast"
import { FiClock, FiDownload, FiRefreshCw, FiTrendingDown, FiTrendingUp } from "react-icons/fi"
import { TbCash, TbWallet, TbCoinRupee } from "react-icons/tb"
import { ParentLayout } from "../../layout/ParentLayout"
import { ErrorState } from "../../components/books-components"
import {
  ProjectRangeFilterBar,
  SelectProjectPrompt,
  StatCard,
  type DateRange,
} from "../../components/attendance-components"
import { formatDate, formatINR } from "../books/utils"
import { attendanceRepository } from "./attendanceRepository"
import { exportCsv, resolveApiError } from "./utils"
import type { ProjectOption, SalaryLabourRow, SalaryReportData } from "./types"

const SHIFT_RATE_LABELS: Array<{ key: keyof SalaryLabourRow["labour"]; label: string }> = [
  { key: "rateDayShift", label: "Day shift" },
  { key: "rateEveningShift", label: "Evening shift" },
  { key: "rateNightShift", label: "Night shift" },
  { key: "rateLateNightShift", label: "Late night shift" },
]

const BreakdownRow = ({
  label,
  value,
  bold,
  valueClass = "text-gray-800",
}: {
  label: string
  value: string
  bold?: boolean
  valueClass?: string
}) => (
  <div className="flex items-center justify-between py-2">
    <span className={`text-sm ${bold ? "font-semibold text-gray-800" : "text-gray-500"}`}>
      {label}
    </span>
    <span className={`text-sm ${bold ? "font-bold" : "font-medium"} ${valueClass}`}>{value}</span>
  </div>
)

const SalaryDetails = () => {
  const navigate = useNavigate()

  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [projectsLoading, setProjectsLoading] = useState(false)

  const [projectId, setProjectId] = useState<string | undefined>()
  const [range, setRange] = useState<DateRange | null>([dayjs().startOf("month"), dayjs()])

  const [report, setReport] = useState<SalaryReportData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedRow, setSelectedRow] = useState<SalaryLabourRow | null>(null)

  const handleUnauthorized = (message: string) => {
    toast.error(message)
    localStorage.clear()
    navigate("/login")
  }

  const fetchProjects = async () => {
    setProjectsLoading(true)
    try {
      setProjects(await attendanceRepository.listProjects())
    } catch (err: any) {
      console.error(err)
      const info = resolveApiError(err, "Failed to load projects")
      if (info.unauthorized) return handleUnauthorized(info.message)
      toast.error(info.message)
    } finally {
      setProjectsLoading(false)
    }
  }

  const fetchSalary = async () => {
    if (!projectId || !range) {
      setReport(null)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await attendanceRepository.getSalary(
        projectId,
        range[0].format("YYYY-MM-DD"),
        range[1].format("YYYY-MM-DD")
      )
      setReport(data)
    } catch (err: any) {
      console.error(err)
      const info = resolveApiError(err, "Failed to load salary details")
      if (info.unauthorized) return handleUnauthorized(info.message)
      setError(info.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProjects()
  }, [])

  useEffect(() => {
    fetchSalary()
  }, [projectId, range])

  const handleExport = () => {
    if (!report || !range) return
    const projectName = projects.find((p) => p.id === projectId)?.name ?? "project"
    exportCsv(
      `salary-details-${projectName}-${range[0].format("YYYY-MM-DD")}-to-${range[1].format("YYYY-MM-DD")}.csv`,
      [
        "Labour",
        "Phone",
        "Present Days",
        "Total Shifts",
        "Shift Earnings",
        "Overtime Hours",
        "Overtime Earnings",
        "Gross Salary",
        "Advances Deducted",
        "Net Payable",
      ],
      report.labours.map((row) => [
        row.labour.name,
        row.labour.phone ?? "",
        row.presentDays,
        row.totalShifts,
        row.shiftEarnings,
        row.overtimeHours,
        row.overtimeEarnings,
        row.grossSalary,
        row.advancesDeducted,
        row.netPayable,
      ])
    )
  }

  const columns = [
    {
      title: "Labour",
      key: "labour",
      render: (row: SalaryLabourRow) => (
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
      key: "presentDays",
      width: 90,
      render: (row: SalaryLabourRow) => (
        <span className="font-medium text-emerald-600">{row.presentDays}</span>
      ),
    },
    {
      title: "Shifts",
      key: "totalShifts",
      width: 80,
      render: (row: SalaryLabourRow) => row.totalShifts,
    },
    {
      title: "Shift Earnings",
      key: "shiftEarnings",
      width: 130,
      render: (row: SalaryLabourRow) => formatINR(row.shiftEarnings),
    },
    {
      title: "OT Hours",
      key: "overtimeHours",
      width: 100,
      render: (row: SalaryLabourRow) =>
        row.overtimeHours > 0 ? `${row.overtimeHours} hrs` : <span className="text-gray-400">—</span>,
    },
    {
      title: "OT Earnings",
      key: "overtimeEarnings",
      width: 120,
      render: (row: SalaryLabourRow) => formatINR(row.overtimeEarnings),
    },
    {
      title: "Gross",
      key: "grossSalary",
      width: 120,
      render: (row: SalaryLabourRow) => (
        <span className="font-medium text-gray-800">{formatINR(row.grossSalary)}</span>
      ),
    },
    {
      title: "Advances",
      key: "advancesDeducted",
      width: 120,
      render: (row: SalaryLabourRow) => (
        <span className="text-red-500">
          {row.advancesDeducted > 0 ? `- ${formatINR(row.advancesDeducted)}` : formatINR(0)}
        </span>
      ),
    },
    {
      title: "Net Payable",
      key: "netPayable",
      width: 130,
      render: (row: SalaryLabourRow) => (
        <span className="font-bold text-emerald-700">{formatINR(row.netPayable)}</span>
      ),
    },
  ]

  return (
    <ParentLayout title="Salary Calculation">
      <div className="flex flex-col gap-6">
        {/* Page header */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50">
                <TbCoinRupee className="text-amber-600" size={24} />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Salary Calculation</h1>
                <p className="text-sm text-gray-500">
                  Labour salaries from attendance, overtime and advances
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                icon={<FiRefreshCw />}
                onClick={fetchSalary}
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
          <SelectProjectPrompt message="Choose a project and date range above to view salary details." />
        ) : error ? (
          <ErrorState message={error} onRetry={fetchSalary} />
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
            <Empty description="No salary data for this project and date range" />
          </div>
        ) : (
          <>
            {/* Totals */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <StatCard
                icon={<TbCash className="text-indigo-600" size={22} />}
                iconBg="bg-indigo-50"
                label="Shift Earnings"
                value={formatINR(report.totals.shiftEarnings)}
              />
              <StatCard
                icon={<FiClock className="text-amber-600" size={22} />}
                iconBg="bg-amber-50"
                label="Overtime Earnings"
                value={formatINR(report.totals.overtimeEarnings)}
              />
              <StatCard
                icon={<FiTrendingUp className="text-blue-600" size={22} />}
                iconBg="bg-blue-50"
                label="Gross Salary"
                value={formatINR(report.totals.grossSalary)}
              />
              <StatCard
                icon={<FiTrendingDown className="text-red-500" size={22} />}
                iconBg="bg-red-50"
                label="Advances Deducted"
                value={formatINR(report.totals.advancesDeducted)}
              />
              <StatCard
                icon={<TbWallet className="text-emerald-600" size={22} />}
                iconBg="bg-emerald-100"
                label="Net Payable"
                value={formatINR(report.totals.netPayable)}
                highlight
              />
            </div>

            {/* Desktop table */}
            <div className="hidden md:block">
              <Table
                dataSource={report.labours}
                columns={columns}
                rowKey={(row) => row.labour.id}
                pagination={false}
                onRow={(row) => ({
                  onClick: () => setSelectedRow(row),
                  className: "cursor-pointer",
                })}
              />
            </div>

            {/* Mobile cards */}
            <div className="flex flex-col gap-3 md:hidden">
              {report.labours.map((row) => (
                <button
                  key={row.labour.id}
                  onClick={() => setSelectedRow(row)}
                  className="rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="m-0 font-semibold text-gray-800">{row.labour.name}</p>
                      {row.labour.phone && (
                        <p className="m-0 text-xs text-gray-400">{row.labour.phone}</p>
                      )}
                    </div>
                    <span className="text-base font-bold text-emerald-700">
                      {formatINR(row.netPayable)}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                    <span className="text-gray-500">Present days</span>
                    <span className="text-right font-medium text-gray-800">
                      {row.presentDays}
                    </span>
                    <span className="text-gray-500">Total shifts</span>
                    <span className="text-right font-medium text-gray-800">
                      {row.totalShifts}
                    </span>
                    <span className="text-gray-500">Gross salary</span>
                    <span className="text-right font-medium text-gray-800">
                      {formatINR(row.grossSalary)}
                    </span>
                    <span className="text-gray-500">Advances</span>
                    <span className="text-right font-medium text-red-500">
                      {row.advancesDeducted > 0
                        ? `- ${formatINR(row.advancesDeducted)}`
                        : formatINR(0)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Per-labour breakdown */}
      <Drawer
        open={!!selectedRow}
        onClose={() => setSelectedRow(null)}
        title={selectedRow?.labour.name}
        width={420}
      >
        {selectedRow && (
          <div className="flex flex-col gap-5">
            {report && (
              <p className="m-0 text-sm text-gray-500">
                {formatDate(report.startDate)} — {formatDate(report.endDate)}
              </p>
            )}

            <div>
              <p className="m-0 mb-1 text-xs font-medium uppercase tracking-wide text-gray-400">
                Shift Rates
              </p>
              <div className="divide-y divide-gray-100 rounded-xl border border-gray-100 bg-gray-50/60 px-4">
                {SHIFT_RATE_LABELS.map(({ key, label }) => (
                  <BreakdownRow
                    key={key}
                    label={label}
                    value={formatINR(Number(selectedRow.labour[key]) || 0)}
                  />
                ))}
              </div>
            </div>

            <div>
              <p className="m-0 mb-1 text-xs font-medium uppercase tracking-wide text-gray-400">
                Attendance
              </p>
              <div className="divide-y divide-gray-100 rounded-xl border border-gray-100 bg-gray-50/60 px-4">
                <BreakdownRow label="Present days" value={String(selectedRow.presentDays)} />
                <BreakdownRow label="Absent days" value={String(selectedRow.absentDays)} />
                <BreakdownRow label="Total shifts" value={String(selectedRow.totalShifts)} />
                <BreakdownRow
                  label="Overtime hours"
                  value={`${selectedRow.overtimeHours} hrs`}
                />
              </div>
            </div>

            <div>
              <p className="m-0 mb-1 text-xs font-medium uppercase tracking-wide text-gray-400">
                Earnings & Deductions
              </p>
              <div className="divide-y divide-gray-100 rounded-xl border border-gray-100 bg-gray-50/60 px-4">
                <BreakdownRow
                  label="Shift earnings"
                  value={formatINR(selectedRow.shiftEarnings)}
                />
                <BreakdownRow
                  label="Overtime earnings"
                  value={formatINR(selectedRow.overtimeEarnings)}
                />
                <BreakdownRow
                  label="Gross salary"
                  value={formatINR(selectedRow.grossSalary)}
                  bold
                />
                <BreakdownRow
                  label="Advances deducted"
                  value={
                    selectedRow.advancesDeducted > 0
                      ? `- ${formatINR(selectedRow.advancesDeducted)}`
                      : formatINR(0)
                  }
                  valueClass="text-red-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
              <span className="text-sm font-semibold text-gray-800">Net Payable</span>
              <span className="text-lg font-bold text-emerald-700">
                {formatINR(selectedRow.netPayable)}
              </span>
            </div>
          </div>
        )}
      </Drawer>
    </ParentLayout>
  )
}

export { SalaryDetails }
