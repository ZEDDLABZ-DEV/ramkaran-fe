/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useContext, useEffect, useMemo, useState } from "react"
import {
  Button,
  Table,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Tooltip,
  Popconfirm,
} from "antd"
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons"
import { FiSearch } from "react-icons/fi"
import moment from "moment"
import { toast } from "react-hot-toast"
import { ParentLayout } from "../../layout/ParentLayout"
import { AuthContext } from "../../context/AuthContext"
import { isAdmin } from "../../utils/roles"
import { getApiErrorMessage } from "../../utils/apiError"
import { useUnits, invalidateActiveUnitsCache, type Unit, type UnitStatus } from "../../hooks/useUnits"

type StatusFilter = UnitStatus | "ALL"

const STATUS_FILTER_OPTIONS: { label: string; value: StatusFilter }[] = [
  { label: "All", value: "ALL" },
  { label: "Active", value: "ACTIVE" },
  { label: "Inactive", value: "INACTIVE" },
]

const Units = () => {
  const { user } = useContext(AuthContext) as any
  const isCurrentUserAdmin = isAdmin(user)

  const { units, loading, loadUnits, createUnit, renameUnit, changeUnitStatus, deleteUnit } = useUnits()
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL")

  const [modalOpen, setModalOpen] = useState(false)
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null)
  const [saving, setSaving] = useState(false)
  const [form] = Form.useForm()

  const [statusChangingId, setStatusChangingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const refresh = () => loadUnits("ALL").catch((error) => toast.error(getApiErrorMessage(error, "Failed to load units")))

  useEffect(() => {
    refresh()
  }, [])

  const filteredUnits = useMemo(() => {
    return units.filter((unit) => {
      const matchesStatus = statusFilter === "ALL" || unit.status === statusFilter
      const matchesSearch = !searchTerm || unit.name?.toLowerCase().includes(searchTerm.toLowerCase())
      return matchesStatus && matchesSearch
    })
  }, [units, statusFilter, searchTerm])

  const openCreateModal = () => {
    setEditingUnit(null)
    form.resetFields()
    setModalOpen(true)
  }

  const openEditModal = (unit: Unit) => {
    setEditingUnit(unit)
    form.setFieldsValue({ name: unit.name })
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setEditingUnit(null)
    form.resetFields()
  }

  const handleSubmit = async (values: { name: string }) => {
    const name = values.name.trim()
    setSaving(true)
    try {
      if (editingUnit) {
        await renameUnit(editingUnit.id, name)
        toast.success("Unit renamed successfully")
      } else {
        await createUnit(name)
        toast.success("Unit created successfully")
      }
      invalidateActiveUnitsCache()
      closeModal()
      refresh()
    } catch (error: any) {
      if (error?.response?.status === 400) {
        form.setFields([
          { name: "name", errors: [getApiErrorMessage(error, "Unit with this name already exists")] },
        ])
      } else {
        toast.error(getApiErrorMessage(error, editingUnit ? "Failed to rename unit" : "Failed to create unit"))
      }
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (unit: Unit) => {
    const nextStatus: UnitStatus = unit.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"
    setStatusChangingId(unit.id)
    try {
      await changeUnitStatus(unit.id, nextStatus)
      invalidateActiveUnitsCache()
      toast.success(`Unit ${nextStatus === "ACTIVE" ? "activated" : "deactivated"} successfully`)
      refresh()
    } catch (error: any) {
      toast.error(getApiErrorMessage(error, "Failed to update unit status"))
    } finally {
      setStatusChangingId(null)
    }
  }

  const handleDelete = async (unit: Unit) => {
    setDeletingId(unit.id)
    try {
      await deleteUnit(unit.id)
      invalidateActiveUnitsCache()
      toast.success("Unit deleted successfully")
      refresh()
    } catch (error: any) {
      toast.error(getApiErrorMessage(error, "Failed to delete unit"))
    } finally {
      setDeletingId(null)
    }
  }

  const columns = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
    },
    {
      title: "Status",
      key: "status",
      width: 160,
      render: (record: Unit) =>
        isCurrentUserAdmin ? (
          <div className="flex items-center gap-2">
            <Switch
              size="small"
              checked={record.status === "ACTIVE"}
              loading={statusChangingId === record.id}
              onChange={() => handleToggleStatus(record)}
            />
            <span className="text-sm text-gray-600">{record.status === "ACTIVE" ? "Active" : "Inactive"}</span>
          </div>
        ) : (
          <Tag color={record.status === "ACTIVE" ? "green" : "red"}>{record.status}</Tag>
        ),
    },
    {
      title: "Created At",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 180,
      render: (createdAt: string) => (createdAt ? moment(createdAt).format("DD MMM YYYY, hh:mm A") : "—"),
    },
    ...(isCurrentUserAdmin
      ? [
          {
            title: "Actions",
            key: "actions",
            width: 120,
            render: (record: Unit) => (
              <div className="flex items-center">
                <Button type="link" onClick={() => openEditModal(record)}>
                  <Tooltip title="Rename Unit">
                    <EditOutlined className="text-lg" />
                  </Tooltip>
                </Button>
                <Popconfirm
                  title="Delete this unit?"
                  description="This permanently removes the unit. Consider deactivating instead if it's already in use."
                  onConfirm={() => handleDelete(record)}
                  okButtonProps={{ danger: true, loading: deletingId === record.id }}
                >
                  <Button type="link" danger>
                    <Tooltip title="Delete Unit">
                      <DeleteOutlined className="text-lg" />
                    </Tooltip>
                  </Button>
                </Popconfirm>
              </div>
            ),
          },
        ]
      : []),
  ]

  return (
    <ParentLayout title="Units of Measurement">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <Input
              placeholder="Search units..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-56 pl-9"
              allowClear
            />
          </div>
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_FILTER_OPTIONS}
            className="w-32"
          />
        </div>

        {isCurrentUserAdmin && (
          <Button
            type="primary"
            className="bg-[#4B5563]! hover:bg-gray-400!"
            onClick={openCreateModal}
          >
            <PlusOutlined />
            Add Unit
          </Button>
        )}
      </div>

      <Table
        loading={loading}
        dataSource={filteredUnits}
        columns={columns}
        pagination={{ pageSize: 10 }}
        rowKey="id"
      />

      <Modal
        title={editingUnit ? "Rename Unit" : "Add Unit"}
        open={modalOpen}
        onCancel={closeModal}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            label="Name"
            name="name"
            rules={[{ required: true, whitespace: true, message: "Please enter a unit name" }]}
          >
            <Input placeholder="e.g. Bags, Tons, Kg" autoFocus />
          </Form.Item>
          <Form.Item className="mb-0 mt-2">
            <div className="flex justify-end gap-2">
              <Button onClick={closeModal}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={saving}>
                {editingUnit ? "Save" : "Add Unit"}
              </Button>
            </div>
          </Form.Item>
        </Form>
      </Modal>
    </ParentLayout>
  )
}

export { Units }
