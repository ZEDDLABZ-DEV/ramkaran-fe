/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { Tabs, Skeleton, Empty, Button } from "antd"
import dayjs from "dayjs"
import { ParentLayout } from "../../layout/ParentLayout"
import { Request } from "../../utils/Request"
import { toast } from "react-hot-toast"
import {
  AllocationCard,
  PaymentCard,
  ExpenseCard,
  AllocateFundModal,
  AddPaymentModal,
  AddExpenseModal,
  KpiCard,
  StatStrip,
  ErrorState,
} from "../../components/books-components"
import {
  parseFundAllocation,
  type AdminProjectExpense,
  type ClientPayment,
  type FundAllocation,
} from "./types"
import { paymentsRepository } from "./paymentsRepository"
import { expensesRepository } from "./expensesRepository"
import { computeFinanceFigures, formatDate, formatINR } from "./utils"
import {
  FiArrowLeft,
  FiPlus,
  FiTrendingUp,
  FiTrendingDown,
  FiDownload,
  FiBriefcase,
  FiCreditCard,
} from "react-icons/fi"
import { TbWallet } from "react-icons/tb"

const STATUS_META: Record<string, { label: string; color: string; bgColor: string }> = {
  ACTIVE: { label: "Active", color: "text-emerald-700", bgColor: "bg-emerald-50" },
  INPROGRESS: { label: "In Progress", color: "text-blue-700", bgColor: "bg-blue-50" },
  NOTSTARTED: { label: "Not Started", color: "text-gray-600", bgColor: "bg-gray-100" },
  PAUSED: { label: "Paused", color: "text-amber-700", bgColor: "bg-amber-50" },
  COMPLETED: { label: "Completed", color: "text-blue-700", bgColor: "bg-blue-50" },
  ACTIONREQUIRED: { label: "Action Required", color: "text-red-700", bgColor: "bg-red-50" },
  ONHOLD: { label: "On Hold", color: "text-amber-700", bgColor: "bg-amber-50" },
  CANCELLED: { label: "Cancelled", color: "text-red-700", bgColor: "bg-red-50" },
}

const byDateDesc = (a: { date: string }, b: { date: string }) =>
  dayjs(b.date).valueOf() - dayjs(a.date).valueOf()

const FinanceDashboard = () => {
  const { projectId = "" } = useParams()
  const navigate = useNavigate()

  const [project, setProject] = useState<any>(null)
  const [allocations, setAllocations] = useState<FundAllocation[]>([])
  const [payments, setPayments] = useState<ClientPayment[]>([])
  const [expenses, setExpenses] = useState<AdminProjectExpense[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [allocateOpen, setAllocateOpen] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null)

  const fetchProject = async () => {
    const res: any = await Request.get("/v1/api/projects/all")
    const found = (res.data || []).find(
      (p: any) => String(p.id ?? p._id) === projectId
    )
    setProject(found ?? null)
  }

  const fetchAllocations = async () => {
    const res: any = await Request.get("/v1/api/budget/all", { params: { projectId } })
    const rows = Array.isArray(res) ? res : res?.data ?? []
    setAllocations((rows as any[]).map(parseFundAllocation).sort(byDateDesc))
  }

  const fetchPayments = async () => {
    try {
      setPayments(await paymentsRepository.list(projectId))
    } catch (err) {
      // Don't let a payments failure take down the whole dashboard
      console.warn("Client payments unavailable", err)
      setPayments([])
    }
  }

  const fetchExpenses = async () => {
    try {
      setExpenses(await expensesRepository.list(projectId))
    } catch (err) {
      // Don't let an expenses failure take down the whole dashboard
      console.warn("Admin project expenses unavailable", err)
      setExpenses([])
    }
  }

  const fetchAll = async () => {
    setLoading(true)
    setError(false)
    try {
      await Promise.all([fetchProject(), fetchAllocations(), fetchPayments(), fetchExpenses()])
    } catch (err) {
      console.error(err)
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteExpense = async (expenseId: string) => {
    setDeletingExpenseId(expenseId)
    try {
      await expensesRepository.remove(expenseId)
      toast.success("Expense deleted successfully")
      await fetchExpenses()
    } catch (err: any) {
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to delete expense")
    } finally {
      setDeletingExpenseId(null)
    }
  }

  useEffect(() => {
    fetchAll()
  }, [projectId])

  const figures = useMemo(
    () => computeFinanceFigures(project, allocations, payments, expenses),
    [project, allocations, payments, expenses]
  )

  const statusKey = project?.status?.toUpperCase?.() ?? ""
  const status = STATUS_META[statusKey]

  const overviewTab = (
    <div className="flex flex-col gap-6">
      {/* Project Info Card */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="m-0 text-lg font-semibold text-gray-900">{project?.name}</h2>
          {status && (
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${status.bgColor} ${status.color}`}
            >
              {status.label}
            </span>
          )}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
          <InfoItem label="Client" value={project?.clientName || "—"} />
          <InfoItem label="Project Budget" value={formatINR(figures.projectBudget)} />
          <InfoItem label="Contract Value" value={formatINR(figures.contractValue)} />
          <InfoItem label="Start Date" value={formatDate(project?.startDate)} />
          <InfoItem label="End Date" value={formatDate(project?.endDate)} />
          <InfoItem label="Location" value={project?.location || "—"} />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<TbWallet size={22} className="text-indigo-600" />}
          iconBg="bg-indigo-50"
          label="Total Site Funds Allocated"
          value={figures.totalAllocated}
        />
        <KpiCard
          icon={<FiTrendingDown size={20} className="text-red-500" />}
          iconBg="bg-red-50"
          label="Site Expenses"
          value={figures.siteExpenses}
        />
        <KpiCard
          icon={<FiCreditCard size={20} className="text-rose-600" />}
          iconBg="bg-rose-50"
          label="Admin Expenses"
          value={figures.adminExpenses}
        />
        <KpiCard
          icon={<FiTrendingDown size={20} className="text-purple-600" />}
          iconBg="bg-purple-50"
          label="Total Expenses"
          value={figures.totalExpenses}
        />
        <KpiCard
          icon={<FiDownload size={20} className="text-emerald-600" />}
          iconBg="bg-emerald-50"
          label="Client Payments Received"
          value={figures.totalReceived}
        />
        <KpiCard
          icon={<FiBriefcase size={20} className="text-amber-600" />}
          iconBg="bg-amber-50"
          label="Cash with Supervisor"
          value={figures.cashBalance}
          negativeAsError
        />
      </div>
    </div>
  )

  const siteFundsTab = (
    <div className="flex flex-col gap-4">
      <StatStrip
        items={[
          { label: "Total Allocated", value: figures.totalAllocated },
          { label: "Total Spent", value: figures.siteExpenses },
          { label: "Cash Balance", value: figures.cashBalance, negativeAsError: true },
        ]}
      />
      <div className="flex justify-end">
        <button
          onClick={() => setAllocateOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
        >
          <FiPlus size={16} />
          Allocate Fund
        </button>
      </div>
      {allocations.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white py-12">
          <Empty description="No site funds allocated for this project yet" />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {allocations.map((allocation) => (
            <AllocationCard key={allocation.id} allocation={allocation} />
          ))}
        </div>
      )}
    </div>
  )

  const expensesTab = (
    <div className="flex flex-col gap-4">
      <StatStrip
        items={[
          { label: "Admin Expenses", value: figures.adminExpenses },
          { label: "Site Expenses", value: figures.siteExpenses },
          { label: "Total Expenses", value: figures.totalExpenses },
        ]}
      />
      <div className="flex justify-end">
        <button
          onClick={() => setExpenseOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
        >
          <FiPlus size={16} />
          Add Expense
        </button>
      </div>
      {expenses.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white py-12">
          <Empty description="No expenses recorded yet — add the first one above" />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {expenses.map((expense) => (
            <ExpenseCard
              key={expense.id}
              expense={expense}
              onDelete={handleDeleteExpense}
              deleting={deletingExpenseId === expense.id}
            />
          ))}
        </div>
      )}
    </div>
  )

  const paymentsTab = (
    <div className="flex flex-col gap-4">
      <StatStrip
        items={[
          { label: "Contract Value", value: figures.contractValue },
          { label: "Received", value: figures.totalReceived },
          { label: "Outstanding", value: figures.outstandingAmount, negativeAsError: true },
        ]}
      />
      <div className="flex justify-end">
        <button
          onClick={() => setPaymentOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
        >
          <FiPlus size={16} />
          Add Payment
        </button>
      </div>
      {payments.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white py-12">
          <Empty description="No client payments recorded for this project yet" />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {payments.map((payment) => (
            <PaymentCard key={payment.id} payment={payment} />
          ))}
        </div>
      )}
    </div>
  )

  const summaryRows: Array<{ label: string; value: number; signColored?: boolean }> = [
    { label: "Contract Value", value: figures.contractValue },
    { label: "Project Budget", value: figures.projectBudget },
    { label: "Total Site Funds Allocated", value: figures.totalAllocated },
    { label: "Site Expenses", value: figures.siteExpenses },
    { label: "Admin Expenses", value: figures.adminExpenses },
    { label: "Total Expenses", value: figures.totalExpenses },
    { label: "Client Payments Received", value: figures.totalReceived },
    { label: "Outstanding Amount", value: figures.outstandingAmount },
    { label: "Cash Balance", value: figures.cashBalance },
    { label: "Expected Profit", value: figures.expectedProfit, signColored: true },
    { label: "Current Profit", value: figures.currentProfit, signColored: true },
  ]

  const summaryTab = (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <ul className="m-0 list-none divide-y divide-gray-100 p-0">
        {summaryRows.map((row) => (
          <li key={row.label} className="flex items-center justify-between px-5 py-3.5">
            <span className="text-sm font-medium text-gray-600">{row.label}</span>
            <span
              className={`text-sm font-bold ${
                row.signColored
                  ? row.value < 0
                    ? "text-red-500"
                    : "text-emerald-600"
                  : "text-gray-800"
              }`}
            >
              {formatINR(row.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )

  return (
    <ParentLayout title="Books">
      {/* Back + Header */}
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => navigate("/books")}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-700"
        >
          <FiArrowLeft size={16} />
        </button>
        <div>
          <h1 className="m-0 text-lg font-semibold text-gray-900">
            {project?.name || "Project Finance"}
          </h1>
          <p className="m-0 text-xs text-gray-500">Project Finance Dashboard</p>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-6">
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <Skeleton active paragraph={{ rows: 2 }} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <Skeleton active paragraph={{ rows: 1 }} title={false} />
              </div>
            ))}
          </div>
        </div>
      ) : error ? (
        <ErrorState message="Failed to load project finance data" onRetry={fetchAll} />
      ) : !project ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-gray-200 bg-white py-16 text-center">
          <h3 className="text-lg font-semibold text-gray-900">Project not found</h3>
          <p className="mt-1 text-sm text-gray-500">
            The project you're looking for doesn't exist or you don't have access.
          </p>
          <Button className="mt-4" onClick={() => navigate("/books")}>
            Back to Books
          </Button>
        </div>
      ) : (
        <Tabs
          defaultActiveKey="overview"
          items={[
            { key: "overview", label: "Overview", children: overviewTab },
            {
              key: "site-funds",
              label: (
                <span className="flex items-center gap-1.5">
                  <TbWallet size={16} /> Site Funds
                </span>
              ),
              children: siteFundsTab,
            },
            {
              key: "project-expenses",
              label: (
                <span className="flex items-center gap-1.5">
                  <FiCreditCard size={14} /> Project Expenses
                </span>
              ),
              children: expensesTab,
            },
            {
              key: "payments",
              label: (
                <span className="flex items-center gap-1.5">
                  <FiDownload size={14} /> Client Payments
                </span>
              ),
              children: paymentsTab,
            },
            {
              key: "summary",
              label: (
                <span className="flex items-center gap-1.5">
                  <FiTrendingUp size={14} /> Finance Summary
                </span>
              ),
              children: summaryTab,
            },
          ]}
        />
      )}

      <AllocateFundModal
        open={allocateOpen}
        projectId={projectId}
        onCancel={() => setAllocateOpen(false)}
        onSuccess={() => {
          setAllocateOpen(false)
          fetchAll()
        }}
      />
      <AddPaymentModal
        open={paymentOpen}
        projectId={projectId}
        onCancel={() => setPaymentOpen(false)}
        onSuccess={() => {
          setPaymentOpen(false)
          fetchAll()
        }}
      />
      <AddExpenseModal
        open={expenseOpen}
        projectId={projectId}
        onCancel={() => setExpenseOpen(false)}
        onSuccess={() => {
          setExpenseOpen(false)
          fetchAll()
        }}
      />
    </ParentLayout>
  )
}

const InfoItem = ({ label, value }: { label: string; value: string }) => (
  <div className="min-w-0">
    <p className="m-0 text-xs font-medium uppercase tracking-wide text-gray-400">{label}</p>
    <p className="m-0 mt-0.5 truncate text-sm font-semibold text-gray-800">{value}</p>
  </div>
)

export { FinanceDashboard }
