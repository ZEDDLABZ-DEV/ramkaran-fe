/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react"
import { Button, DatePicker, Popconfirm, Select, Table, Tooltip } from "antd"
import { PlusOutlined, DeleteOutlined } from "@ant-design/icons"
import { FiChevronDown, FiRefreshCw } from "react-icons/fi"
import { TbWallet } from "react-icons/tb"
import type { Dayjs } from "dayjs"
import { toast } from "react-hot-toast"
import { Request } from "../../utils/Request"
import { advancesRepository, labourRepository } from "../../pages/labour/labourRepository"
import type { LabourAdvance } from "../../pages/labour/types"
import { formatDate, formatINR } from "../../pages/books/utils"
import { AddAdvanceModal, type SelectOption } from "./AddAdvanceModal"

const { RangePicker } = DatePicker

/** Advances are currently recorded from the mobile app only; flip to re-enable. */
const SHOW_GIVE_ADVANCE = false

/**
 * Advance payments given to labours, filterable by project, labour and date
 * range. Supports recording new advances and deleting existing ones.
 */
export const AdvancesSection = () => {
  const [advances, setAdvances] = useState<LabourAdvance[]>([])
  const [totalAmount, setTotalAmount] = useState(0)
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const [projectOptions, setProjectOptions] = useState<SelectOption[]>([])
  const [labourOptions, setLabourOptions] = useState<SelectOption[]>([])

  const [projectId, setProjectId] = useState<string | undefined>()
  const [labourId, setLabourId] = useState<string | undefined>()
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null)

  const [addModalOpen, setAddModalOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const projectNames = useMemo(
    () => Object.fromEntries(projectOptions.map((o) => [o.value, o.label])),
    [projectOptions]
  )
  const labourNames = useMemo(
    () => Object.fromEntries(labourOptions.map((o) => [o.value, o.label])),
    [labourOptions]
  )

  const fetchOptions = async () => {
    try {
      const [projectsRes, labours] = await Promise.all([
        Request.get("/v1/api/projects/all") as Promise<any>,
        labourRepository.list(),
      ])
      setProjectOptions(
        (projectsRes?.data ?? []).map((p: any) => ({
          label: p.name ?? "Unnamed project",
          value: String(p.id ?? p._id),
        }))
      )
      setLabourOptions(
        labours.map((l: any) => ({
          label: l.name ?? "Unnamed labour",
          value: String(l.id ?? l._id),
        }))
      )
    } catch (err) {
      console.error(err)
      toast.error("Failed to load projects / labours")
    }
  }

  const fetchAdvances = async () => {
    setLoading(true)
    try {
      const result = await advancesRepository.list({
        projectId,
        labourId,
        startDate: dateRange?.[0]?.format("YYYY-MM-DD"),
        endDate: dateRange?.[1]?.format("YYYY-MM-DD"),
      })
      setAdvances(result.advances)
      setTotalAmount(result.totalAmount)
      setCount(result.count)
    } catch (err) {
      console.error(err)
      toast.error("Failed to load advances")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOptions()
  }, [])

  useEffect(() => {
    fetchAdvances()
  }, [projectId, labourId, dateRange])

  const handleDelete = async (advance: LabourAdvance) => {
    setDeletingId(advance.id)
    try {
      await advancesRepository.remove(advance.id)
      toast.success("Advance deleted successfully")
      fetchAdvances()
    } catch (err: any) {
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to delete advance")
    } finally {
      setDeletingId(null)
    }
  }

  const filterOption = (input: string, option?: SelectOption) =>
    (option?.label ?? "").toLowerCase().includes(input.toLowerCase())

  const columns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 130,
      render: (date: string) => formatDate(date),
    },
    {
      title: "Labour",
      dataIndex: "labourId",
      key: "labourId",
      render: (id: string) => labourNames[id] ?? id ?? "—",
    },
    {
      title: "Project",
      dataIndex: "projectId",
      key: "projectId",
      render: (id: string) => projectNames[id] ?? id ?? "—",
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      width: 130,
      render: (amount: number) => (
        <span className="font-semibold text-gray-800">{formatINR(amount)}</span>
      ),
    },
    {
      title: "Notes",
      dataIndex: "notes",
      key: "notes",
      render: (notes?: string) => notes || "—",
    },
    {
      title: "Actions",
      key: "actions",
      width: 80,
      render: (record: LabourAdvance) => (
        <Popconfirm
          title="Delete advance"
          description="Are you sure you want to delete this advance?"
          okText="Delete"
          okButtonProps={{ danger: true }}
          onConfirm={() => handleDelete(record)}
        >
          <Button type="link" danger loading={deletingId === record.id}>
            <Tooltip title="Delete Advance">
              <DeleteOutlined className="text-lg" />
            </Tooltip>
          </Button>
        </Popconfirm>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      {/* Summary + actions */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50">
              <TbWallet className="text-amber-600" size={22} />
            </div>
            <div>
              <p className="m-0 text-xs font-medium uppercase tracking-wide text-gray-400">
                Total Advances{count > 0 && ` (${count})`}
              </p>
              <p className="m-0 text-xl font-bold text-gray-800">{formatINR(totalAmount)}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button icon={<FiRefreshCw />} onClick={fetchAdvances} loading={loading}>
              Refresh
            </Button>
            {SHOW_GIVE_ADVANCE && (
              <Button
                type="primary"
                className="bg-[#4B5563]! hover:bg-gray-400!"
                icon={<PlusOutlined />}
                onClick={() => setAddModalOpen(true)}
              >
                Give Advance
              </Button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-4">
          <Select
            allowClear
            showSearch
            placeholder="All projects"
            value={projectId}
            onChange={setProjectId}
            filterOption={filterOption}
            options={projectOptions}
            className="w-56"
            suffixIcon={<FiChevronDown className="text-gray-400" />}
          />
          <Select
            allowClear
            showSearch
            placeholder="All labours"
            value={labourId}
            onChange={setLabourId}
            filterOption={filterOption}
            options={labourOptions}
            className="w-56"
            suffixIcon={<FiChevronDown className="text-gray-400" />}
          />
          <RangePicker
            value={dateRange}
            onChange={(range) => setDateRange(range)}
            format="DD MMM YYYY"
          />
        </div>
      </div>

      <Table
        loading={loading}
        dataSource={advances}
        columns={columns}
        rowKey="id"
        pagination={false}
        locale={{ emptyText: "No advances recorded yet" }}
      />

      <AddAdvanceModal
        open={SHOW_GIVE_ADVANCE && addModalOpen}
        projectOptions={projectOptions}
        labourOptions={labourOptions}
        defaultProjectId={projectId}
        defaultLabourId={labourId}
        onCancel={() => setAddModalOpen(false)}
        onSuccess={() => {
          setAddModalOpen(false)
          fetchAdvances()
        }}
      />
    </div>
  )
}
