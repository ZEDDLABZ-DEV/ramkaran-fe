/* eslint-disable @typescript-eslint/no-explicit-any */

import { useContext, useEffect, useState } from "react"
import {
  Modal,
  Form,
  Input,
  Skeleton,
  Empty,
  Select,
  Tag,
  Upload,
  Button,
} from "antd"
import { toast } from "react-hot-toast"
import { ParentLayout } from "../../layout/ParentLayout"
import { Request } from "../../utils/Request"
import { AuthContext } from "../../context/AuthContext"
import {
  FiPlus,
  FiSearch,
  FiMoreVertical,
  FiEdit2,
  FiTrash2,
  FiUser,
  FiPhone,
  FiMail,
  FiMapPin,
  FiFileText,
  FiEye,
  FiSettings,
  FiTag,
  FiClock,
  FiCheck,
  FiX,
} from "react-icons/fi"
import { HiOutlineOfficeBuilding } from "react-icons/hi"
import { UploadOutlined } from "@ant-design/icons"

const normFile = (e: any) => {
  if (Array.isArray(e)) return e
  return e?.fileList
}

/** Matches backend `vendorDocumentsUpload`: PDF + images (PNG, JPEG, WebP, …; not SVG) */
const VENDOR_DOC_ACCEPT =
  "image/*,.pdf,application/pdf,.jpg,.jpeg,.png,.gif,.webp,.bmp,.tif,.tiff,.heic,.heif,.avif"

function appendVendorPdfFiles(fd: FormData, values: any) {
  const fields: [string, string][] = [
    ["gstCertificate", "gstCertificate"],
    ["cancelledCheque", "cancelledCheque"],
    ["agreementQuotation", "agreementQuotation"],
    ["panCard", "panCard"],
  ]
  for (const [formKey, apiName] of fields) {
    const list = values[formKey]
    const file = list?.[0]?.originFileObj ?? list?.[0]
    if (file instanceof File) {
      fd.append(apiName, file)
    }
  }
}

function buildVendorFormData(values: any) {
  const fd = new FormData()
  const keys = [
    "name",
    "vendorType",
    "contactPerson",
    "phone",
    "email",
    "address",
    "city",
    "state",
    "country",
    "zipCode",
    "gstNumber",
    "panNumber",
    "bankName",
    "accountHolderName",
    "accountNumber",
    "ifscCode",
    "notes",
  ] as const
  for (const k of keys) {
    const v = values[k]
    if (v !== undefined && v !== null && v !== "") {
      fd.append(k, String(v))
    }
  }
  appendVendorPdfFiles(fd, values)
  return fd
}

/** Fallback matching Prisma `VendorType` — used until the types API responds */
const DEFAULT_VENDOR_TYPE_OPTIONS = [
  { value: "MATERIAL_SUPPLIER", label: "Material Supplier" },
  { value: "LABOR_CONTRACTOR", label: "Labor Contractor" },
  { value: "SERVICE_PROVIDER", label: "Service Provider" },
  { value: "EQUIPMENT_RENTAL", label: "Equipment Rental" },
  { value: "TRANSPORTER", label: "Transporter" },
]

interface VendorTypeOption {
  value: string
  label: string
}

/** "ELECTRICAL_CONTRACTOR" -> "Electrical Contractor" */
function prettifyTypeName(name: string) {
  return name
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}

/** "Electrical Contractor" -> "ELECTRICAL_CONTRACTOR" (backend name format) */
function normalizeTypeName(label: string) {
  return label
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
}

interface Vendor {
  id: string
  name: string
  vendorType?: string
  contactPerson?: string
  phone?: string
  email?: string
  address?: string
  city?: string
  state?: string
  country?: string
  zipCode?: string
  gstNumber?: string
  panNumber?: string
  bankName?: string
  accountHolderName?: string
  accountNumber?: string
  ifscCode?: string
  gstCertificateUrl?: string
  cancelledChequeUrl?: string
  agreementQuotationUrl?: string
  panCardUrl?: string
  notes?: string
  approvalStatus?: "PENDING" | "APPROVED" | "REJECTED"
  status?: string
  createdAt?: string
}

const Vendors = () => {
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [loading, setLoading] = useState(false)
  const { permissions = [], user } = useContext(AuthContext) as any
  const roleName = user?.role?.name?.toLowerCase?.()
  const isAdmin = roleName === "admin" || roleName === "super_admin"
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [createLoading, setCreateLoading] = useState(false)
  const [form] = Form.useForm()

  // Filters
  const [searchTerm, setSearchTerm] = useState("")

  // Actions
  const [actionMenuVendor, setActionMenuVendor] = useState<string | null>(null)
  const [approvingVendorId, setApprovingVendorId] = useState<string | null>(null)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null)
  const [editForm] = Form.useForm()

  // View details
  const [viewModalOpen, setViewModalOpen] = useState(false)
  const [viewingVendor, setViewingVendor] = useState<Vendor | null>(null)

  // Vendor types (admin-managed catalogue)
  const [vendorTypeOptions, setVendorTypeOptions] = useState<VendorTypeOption[]>(
    DEFAULT_VENDOR_TYPE_OPTIONS
  )
  const [typesModalOpen, setTypesModalOpen] = useState(false)
  const [typesLoading, setTypesLoading] = useState(false)
  const [typeSaving, setTypeSaving] = useState(false)
  const [typeForm] = Form.useForm()

  const vendorTypeLabel = (t?: string) => {
    if (!t) return ""
    return vendorTypeOptions.find((o) => o.value === t)?.label ?? prettifyTypeName(t)
  }

  const getVendorTypes = async () => {
    setTypesLoading(true)
    try {
      const res: any = await Request.get("/v1/api/vendors/types")
      const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []
      const options = rows
        .map((t: any) => {
          const value = t?.name ?? (typeof t === "string" ? t : "")
          return {
            value,
            label: t?.description || prettifyTypeName(value),
          }
        })
        .filter((o: VendorTypeOption) => o.value)
      if (options.length) setVendorTypeOptions(options)
    } catch (error) {
      // Keep the default options if the catalogue can't be loaded.
      console.log(error)
    } finally {
      setTypesLoading(false)
    }
  }

  const handleAddVendorType = async (values: any) => {
    try {
      setTypeSaving(true)
      const name = normalizeTypeName(values.name)
      const res = (await Request.post("/v1/api/vendors/types", {
        name,
        description: values.description?.trim() || prettifyTypeName(name),
      })) as { message?: string }
      toast.success(res?.message || "Vendor type added")
      typeForm.resetFields()
      await getVendorTypes()
    } catch (error: any) {
      console.log(error)
      toast.error(error?.response?.data?.message || "Failed to add vendor type")
    } finally {
      setTypeSaving(false)
    }
  }

  const handleCloseCreateModal = () => {
    setCreateModalOpen(false)
    form.resetFields()
  }

  const handleCreateVendor = async (values: any) => {
    try {
      setCreateLoading(true)
      const fd = buildVendorFormData({
        ...values,
        zipCode: values.zipCode || values.pincode,
      })
      const res = (await Request.post("/v1/api/vendors", fd)) as { message?: string }
      await getVendors()
      handleCloseCreateModal()
      toast.success(res?.message || "Vendor saved")
    } catch (error) {
      console.log(error)
      toast.error("Failed to create vendor")
    } finally {
      setCreateLoading(false)
    }
  }

  const getVendors = async () => {
    setLoading(true)
    try {
      const response = await Request.get("/v1/api/vendors")
      setVendors(response.data || [])
    } catch (error) {
      console.log(error)
      toast.error("Failed to load vendors")
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteVendor = async (vendorId: string) => {
    try {
      await Request.delete(`/v1/api/vendors/${vendorId}`)
      setVendors((prev) => prev.filter((v) => v.id !== vendorId))
      toast.success("Vendor deleted")
      setActionMenuVendor(null)
    } catch (error) {
      console.log(error)
      toast.error("Failed to delete vendor")
    }
  }

  const handleVendorApproval = async (
    vendorId: string,
    approvalStatus: "APPROVED" | "REJECTED"
  ) => {
    try {
      setApprovingVendorId(vendorId)
      const res = (await Request.patch(`/v1/api/vendors/${vendorId}/approval`, {
        approvalStatus,
      })) as { message?: string }
      toast.success(
        res?.message ||
          (approvalStatus === "APPROVED" ? "Vendor approved" : "Vendor rejected")
      )
      setActionMenuVendor(null)
      // Keep the open details modal in sync with the new status.
      setViewingVendor((prev) =>
        prev && prev.id === vendorId ? { ...prev, approvalStatus } : prev
      )
      await getVendors()
    } catch (error: any) {
      console.log(error)
      toast.error(error?.response?.data?.message || "Failed to update approval")
    } finally {
      setApprovingVendorId(null)
    }
  }

  const openEditModal = (vendor: Vendor) => {
    setEditingVendor(vendor)
    editForm.setFieldsValue({
      name: vendor.name,
      vendorType: vendor.vendorType,
      contactPerson: vendor.contactPerson,
      phone: vendor.phone,
      email: vendor.email,
      address: vendor.address,
      city: vendor.city,
      state: vendor.state,
      country: vendor.country,
      zipCode: vendor.zipCode,
      gstNumber: vendor.gstNumber,
      panNumber: vendor.panNumber,
      bankName: vendor.bankName,
      accountHolderName: vendor.accountHolderName,
      accountNumber: vendor.accountNumber,
      ifscCode: vendor.ifscCode,
      notes: vendor.notes,
    })
    setEditModalOpen(true)
    setActionMenuVendor(null)
  }

  const openViewModal = (vendor: Vendor) => {
    setViewingVendor(vendor)
    setViewModalOpen(true)
    setActionMenuVendor(null)
  }

  const handleEditVendor = async (values: any) => {
    if (!editingVendor) return

    try {
      const fd = buildVendorFormData({
        ...values,
        zipCode: values.zipCode || values.pincode,
      })
      await Request.put(`/v1/api/vendors/${editingVendor.id}`, fd)
      await getVendors()
      toast.success("Vendor updated")
      setEditModalOpen(false)
      setEditingVendor(null)
      editForm.resetFields()
    } catch (error) {
      console.log(error)
      toast.error("Failed to update vendor")
    }
  }

  useEffect(() => {
    getVendors()
    getVendorTypes()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Filter vendors
  const filteredVendors = vendors.filter((vendor) => {
    const q = searchTerm.toLowerCase()
    const matchesSearch =
      !searchTerm ||
      vendor.name?.toLowerCase().includes(q) ||
      vendor.contactPerson?.toLowerCase().includes(q) ||
      vendor.email?.toLowerCase().includes(q) ||
      vendor.phone?.toLowerCase().includes(q) ||
      vendor.city?.toLowerCase().includes(q) ||
      vendor.gstNumber?.toLowerCase().includes(q) ||
      vendorTypeLabel(vendor.vendorType).toLowerCase().includes(q) ||
      (vendor.vendorType?.toLowerCase().includes(q) ?? false)

    return matchesSearch
  })

  const pendingCount = vendors.filter((v) => v.approvalStatus === "PENDING").length

  const canCreateVendors = permissions.find((p: any) => p.name === "create_vendors") || permissions.find((p: any) => p.name === "view_users")
  const canEditVendors = permissions.find((p: any) => p.name === "edit_vendors") || permissions.find((p: any) => p.name === "view_users")
  const canDeleteVendors = permissions.find((p: any) => p.name === "delete_vendors") || permissions.find((p: any) => p.name === "view_users")

  return (
    <ParentLayout title="Vendors">
      <div className="flex flex-col gap-6">
        {/* Page Header */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50">
                <HiOutlineOfficeBuilding className="text-purple-600" size={24} />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Vendors</h1>
                <p className="text-sm text-gray-500">Manage your vendor database</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isAdmin && (
                <button
                  onClick={() => setTypesModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                >
                  <FiSettings size={18} />
                  Vendor Types
                </button>
              )}
              {canCreateVendors && (
                <button
                  onClick={() => setCreateModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <FiPlus size={18} />
                  Add Vendor
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50">
                <HiOutlineOfficeBuilding className="text-purple-600" size={20} />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{vendors.length}</p>
                <p className="text-xs text-gray-500">Total Vendors</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50">
                <FiClock className="text-amber-600" size={20} />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{pendingCount}</p>
                <p className="text-xs text-gray-500">Pending Approval</p>
              </div>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <Input
              placeholder="Search vendors by name, contact person, email, or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-10 pl-10 rounded-lg border-gray-200"
              allowClear
            />
          </div>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="text-sm font-medium text-violet-600 hover:text-violet-700"
            >
              Clear
            </button>
          )}
        </div>

        {/* Vendor List */}
        {loading ? (
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <Skeleton active paragraph={{ rows: 5 }} />
          </div>
        ) : filteredVendors.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white py-16 shadow-sm">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={searchTerm ? "No vendors match your search" : "No vendors yet"}
            >
              {canCreateVendors && !searchTerm && (
                <button
                  onClick={() => setCreateModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <FiPlus size={16} />
                  Add first vendor
                </button>
              )}
            </Empty>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Vendor Count Header */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-500">
                {filteredVendors.length} vendor{filteredVendors.length !== 1 ? "s" : ""}
              </span>
            </div>

            {/* Vendor Cards */}
            {filteredVendors.map((vendor) => (
              <div
                key={vendor.id}
                className="rounded-xl border border-gray-200 bg-white shadow-sm transition-all hover:shadow-md"
              >
                {/* Vendor Header */}
                <div className="flex items-start gap-4 p-4">
                  {/* Icon */}
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50">
                    <HiOutlineOfficeBuilding className="text-purple-600" size={20} />
                  </div>

                  {/* Vendor Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-gray-900">
                            {vendor.name}
                          </h3>
                          {vendor.approvalStatus === "PENDING" && (
                            <Tag color="gold">Pending approval</Tag>
                          )}
                          {vendor.approvalStatus === "REJECTED" && (
                            <Tag color="red">Rejected</Tag>
                          )}
                        </div>
                        {vendor.vendorType && (
                          <p className="mt-0.5 text-xs font-medium text-violet-600">
                            {vendorTypeLabel(vendor.vendorType)}
                          </p>
                        )}
                        {vendor.contactPerson && (
                          <p className="mt-1 text-sm text-gray-600">
                            <span className="font-medium">Contact:</span> {vendor.contactPerson}
                          </p>
                        )}
                      </div>

                      {/* Actions Menu */}
                      <div className="relative shrink-0">
                        <button
                          onClick={() => setActionMenuVendor(actionMenuVendor === vendor.id ? null : vendor.id)}
                          className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                        >
                          <FiMoreVertical size={18} />
                        </button>
                        {actionMenuVendor === vendor.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setActionMenuVendor(null)} />
                            <div className="absolute right-0 top-9 z-20 w-52 rounded-xl border border-gray-200 bg-white py-2 shadow-xl">
                              <button
                                onClick={() => openViewModal(vendor)}
                                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50"
                              >
                                <FiEye size={16} className="text-gray-400" />
                                View Details
                              </button>
                              {isAdmin && vendor.approvalStatus === "PENDING" && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleVendorApproval(vendor.id, "APPROVED")
                                    }
                                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                                  >
                                    Approve vendor
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleVendorApproval(vendor.id, "REJECTED")
                                    }
                                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                                  >
                                    Reject vendor
                                  </button>
                                </>
                              )}
                              {canEditVendors && (
                                <button
                                  onClick={() => openEditModal(vendor)}
                                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50"
                                >
                                  <FiEdit2 size={16} className="text-gray-400" />
                                  Edit Vendor
                                </button>
                              )}
                              {canDeleteVendors && (
                                <>
                                  <div className="my-1 border-t border-gray-100" />
                                  <button
                                    onClick={() => handleDeleteVendor(vendor.id)}
                                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50"
                                  >
                                    <FiTrash2 size={16} />
                                    Delete Vendor
                                  </button>
                                </>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Vendor Meta Info */}
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600">
                      {vendor.phone && (
                        <div className="flex items-center gap-1.5">
                          <FiPhone size={14} className="text-gray-400" />
                          {vendor.phone}
                        </div>
                      )}
                      {vendor.email && (
                        <div className="flex items-center gap-1.5">
                          <FiMail size={14} className="text-gray-400" />
                          {vendor.email}
                        </div>
                      )}
                      {vendor.city && (
                        <div className="flex items-center gap-1.5">
                          <FiMapPin size={14} className="text-gray-400" />
                          {vendor.city}{vendor.state && `, ${vendor.state}`}
                        </div>
                      )}
                    </div>

                    {vendor.gstNumber && (
                      <div className="mt-2 text-xs text-gray-500">
                        <span className="font-medium">GST:</span> {vendor.gstNumber}
                      </div>
                    )}
                  </div>
                </div>

                {/* Vendor Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 bg-gray-50/50 px-4 py-3">
                  {isAdmin && vendor.approvalStatus === "PENDING" && (
                    <>
                      <button
                        onClick={() => handleVendorApproval(vendor.id, "APPROVED")}
                        disabled={approvingVendorId === vendor.id}
                        className="flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <FiCheck size={14} />
                        {approvingVendorId === vendor.id ? "Updating..." : "Approve"}
                      </button>
                      <button
                        onClick={() => handleVendorApproval(vendor.id, "REJECTED")}
                        disabled={approvingVendorId === vendor.id}
                        className="flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                      >
                        <FiX size={14} />
                        Reject
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => openViewModal(vendor)}
                    className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                  >
                    <FiEye size={14} />
                    View
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Vendor Modal */}
      <Modal
        title="Add Vendor"
        open={createModalOpen}
        onCancel={handleCloseCreateModal}
        footer={null}
        width={800}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateVendor}
          className="mt-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              label="Vendor Name"
              name="name"
              rules={[{ required: true, message: "Please enter vendor name" }]}
              className="col-span-2"
            >
              <Input placeholder="Enter vendor/company name" />
            </Form.Item>

            <Form.Item
              label="Vendor Type"
              name="vendorType"
              rules={[{ required: true, message: "Please select vendor type" }]}
              className="col-span-2"
            >
              <Select
                placeholder="Select vendor type"
                loading={typesLoading}
                options={vendorTypeOptions}
              />
            </Form.Item>

            <Form.Item label="Contact Person" name="contactPerson">
              <Input placeholder="Enter contact person name" prefix={<FiUser className="text-gray-400" size={14} />} />
            </Form.Item>

            <Form.Item label="Phone" name="phone">
              <Input placeholder="Enter phone number" prefix={<FiPhone className="text-gray-400" size={14} />} />
            </Form.Item>

            <Form.Item
              label="Email"
              name="email"
              rules={[{ type: "email", message: "Please enter a valid email" }]}
              className="col-span-2"
            >
              <Input placeholder="Enter email address" prefix={<FiMail className="text-gray-400" size={14} />} />
            </Form.Item>

            <Form.Item label="Address" name="address" className="col-span-2">
              <Input.TextArea rows={2} placeholder="Enter street address" />
            </Form.Item>

            <Form.Item label="City" name="city">
              <Input placeholder="Enter city" />
            </Form.Item>

            <Form.Item label="State" name="state">
              <Input placeholder="Enter state" />
            </Form.Item>

            <Form.Item label="Country" name="country">
              <Input placeholder="Enter country" />
            </Form.Item>

            <Form.Item label="Pincode" name="zipCode">
              <Input placeholder="Enter pincode" />
            </Form.Item>

            <Form.Item label="GST Number (optional)" name="gstNumber">
              <Input placeholder="Enter GST number" />
            </Form.Item>

            <Form.Item label="PAN Number (optional)" name="panNumber">
              <Input placeholder="Enter PAN number" />
            </Form.Item>

            <p className="col-span-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              Bank &amp; payment (optional)
            </p>
            <Form.Item label="Bank Name" name="bankName">
              <Input placeholder="Bank name" />
            </Form.Item>
            <Form.Item label="Account Holder Name" name="accountHolderName">
              <Input placeholder="As per bank records" />
            </Form.Item>
            <Form.Item label="Account Number" name="accountNumber">
              <Input placeholder="Account number" />
            </Form.Item>
            <Form.Item label="IFSC Code" name="ifscCode">
              <Input placeholder="IFSC" />
            </Form.Item>

            <p className="col-span-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              Documents (optional) — PDF or image
            </p>
            <Form.Item
              label="GST certificate (PDF or image)"
              name="gstCertificate"
              valuePropName="fileList"
              getValueFromEvent={normFile}
              className="col-span-2"
            >
              <Upload beforeUpload={() => false} maxCount={1} accept={VENDOR_DOC_ACCEPT}>
                <Button icon={<UploadOutlined />}>Upload file</Button>
              </Upload>
            </Form.Item>
            <Form.Item
              label="Cancelled cheque (PDF or image)"
              name="cancelledCheque"
              valuePropName="fileList"
              getValueFromEvent={normFile}
              className="col-span-2"
            >
              <Upload beforeUpload={() => false} maxCount={1} accept={VENDOR_DOC_ACCEPT}>
                <Button icon={<UploadOutlined />}>Upload file</Button>
              </Upload>
            </Form.Item>
            <Form.Item
              label="Agreement / quotation (PDF or image)"
              name="agreementQuotation"
              valuePropName="fileList"
              getValueFromEvent={normFile}
              className="col-span-2"
            >
              <Upload beforeUpload={() => false} maxCount={1} accept={VENDOR_DOC_ACCEPT}>
                <Button icon={<UploadOutlined />}>Upload file</Button>
              </Upload>
            </Form.Item>
            <Form.Item
              label="PAN card (PDF or image)"
              name="panCard"
              valuePropName="fileList"
              getValueFromEvent={normFile}
              className="col-span-2"
            >
              <Upload beforeUpload={() => false} maxCount={1} accept={VENDOR_DOC_ACCEPT}>
                <Button icon={<UploadOutlined />}>Upload file</Button>
              </Upload>
            </Form.Item>

            <Form.Item label="Notes" name="notes" className="col-span-2">
              <Input.TextArea rows={2} placeholder="Additional notes or remarks" />
            </Form.Item>
          </div>

          <div className="flex justify-end gap-3 pt-4 mt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={handleCloseCreateModal}
              className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
            >
              {createLoading ? "Creating..." : "Create Vendor"}
            </button>
          </div>
        </Form>
      </Modal>

      {/* Edit Vendor Modal */}
      <Modal
        title="Edit Vendor"
        open={editModalOpen}
        onCancel={() => {
          setEditModalOpen(false)
          setEditingVendor(null)
          editForm.resetFields()
        }}
        footer={null}
        width={800}
      >
        <Form form={editForm} layout="vertical" onFinish={handleEditVendor} className="mt-4">
          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              label="Vendor Name"
              name="name"
              rules={[{ required: true, message: "Please enter vendor name" }]}
              className="col-span-2"
            >
              <Input placeholder="Enter vendor/company name" />
            </Form.Item>

            <Form.Item
              label="Vendor Type"
              name="vendorType"
              rules={[{ required: true, message: "Please select vendor type" }]}
              className="col-span-2"
            >
              <Select
                placeholder="Select vendor type"
                loading={typesLoading}
                options={vendorTypeOptions}
              />
            </Form.Item>

            <Form.Item label="Contact Person" name="contactPerson">
              <Input placeholder="Enter contact person name" prefix={<FiUser className="text-gray-400" size={14} />} />
            </Form.Item>

            <Form.Item label="Phone" name="phone">
              <Input placeholder="Enter phone number" prefix={<FiPhone className="text-gray-400" size={14} />} />
            </Form.Item>

            <Form.Item
              label="Email"
              name="email"
              rules={[{ type: "email", message: "Please enter a valid email" }]}
              className="col-span-2"
            >
              <Input placeholder="Enter email address" prefix={<FiMail className="text-gray-400" size={14} />} />
            </Form.Item>

            <Form.Item label="Address" name="address" className="col-span-2">
              <Input.TextArea rows={2} placeholder="Enter street address" />
            </Form.Item>

            <Form.Item label="City" name="city">
              <Input placeholder="Enter city" />
            </Form.Item>

            <Form.Item label="State" name="state">
              <Input placeholder="Enter state" />
            </Form.Item>

            <Form.Item label="Country" name="country">
              <Input placeholder="Enter country" />
            </Form.Item>

            <Form.Item label="Pincode" name="zipCode">
              <Input placeholder="Enter pincode" />
            </Form.Item>

            <Form.Item label="GST Number (optional)" name="gstNumber">
              <Input placeholder="Enter GST number" />
            </Form.Item>

            <Form.Item label="PAN Number (optional)" name="panNumber">
              <Input placeholder="Enter PAN number" />
            </Form.Item>

            <p className="col-span-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              Bank &amp; payment (optional)
            </p>
            <Form.Item label="Bank Name" name="bankName">
              <Input placeholder="Bank name" />
            </Form.Item>
            <Form.Item label="Account Holder Name" name="accountHolderName">
              <Input placeholder="As per bank records" />
            </Form.Item>
            <Form.Item label="Account Number" name="accountNumber">
              <Input placeholder="Account number" />
            </Form.Item>
            <Form.Item label="IFSC Code" name="ifscCode">
              <Input placeholder="IFSC" />
            </Form.Item>

            <p className="col-span-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              Documents (optional) — PDF or image. Upload new files to replace existing.
            </p>
            <Form.Item
              label="GST certificate (PDF or image)"
              name="gstCertificate"
              valuePropName="fileList"
              getValueFromEvent={normFile}
              className="col-span-2"
            >
              <Upload beforeUpload={() => false} maxCount={1} accept={VENDOR_DOC_ACCEPT}>
                <Button icon={<UploadOutlined />}>Upload file</Button>
              </Upload>
            </Form.Item>
            <Form.Item
              label="Cancelled cheque (PDF or image)"
              name="cancelledCheque"
              valuePropName="fileList"
              getValueFromEvent={normFile}
              className="col-span-2"
            >
              <Upload beforeUpload={() => false} maxCount={1} accept={VENDOR_DOC_ACCEPT}>
                <Button icon={<UploadOutlined />}>Upload file</Button>
              </Upload>
            </Form.Item>
            <Form.Item
              label="Agreement / quotation (PDF or image)"
              name="agreementQuotation"
              valuePropName="fileList"
              getValueFromEvent={normFile}
              className="col-span-2"
            >
              <Upload beforeUpload={() => false} maxCount={1} accept={VENDOR_DOC_ACCEPT}>
                <Button icon={<UploadOutlined />}>Upload file</Button>
              </Upload>
            </Form.Item>
            <Form.Item
              label="PAN card (PDF or image)"
              name="panCard"
              valuePropName="fileList"
              getValueFromEvent={normFile}
              className="col-span-2"
            >
              <Upload beforeUpload={() => false} maxCount={1} accept={VENDOR_DOC_ACCEPT}>
                <Button icon={<UploadOutlined />}>Upload file</Button>
              </Upload>
            </Form.Item>

            <Form.Item label="Notes" name="notes" className="col-span-2">
              <Input.TextArea rows={2} placeholder="Additional notes or remarks" />
            </Form.Item>
          </div>

          <div className="flex justify-end gap-3 pt-4 mt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={() => {
                setEditModalOpen(false)
                setEditingVendor(null)
                editForm.resetFields()
              }}
              className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              Save Changes
            </button>
          </div>
        </Form>
      </Modal>

      {/* View Details Modal */}
      <Modal
        title="Vendor Details"
        open={viewModalOpen}
        onCancel={() => {
          setViewModalOpen(false)
          setViewingVendor(null)
        }}
        footer={null}
        width={700}
      >
        {viewingVendor && (
          <div className="mt-4 space-y-6">
            {/* Header Info */}
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-bold text-gray-900">{viewingVendor.name}</h3>
                {viewingVendor.vendorType && (
                  <p className="text-sm text-violet-600 mt-1 font-medium">
                    {vendorTypeLabel(viewingVendor.vendorType)}
                  </p>
                )}
                {viewingVendor.approvalStatus && (
                  <div className="mt-2">
                    <Tag
                      color={
                        viewingVendor.approvalStatus === "APPROVED"
                          ? "green"
                          : viewingVendor.approvalStatus === "PENDING"
                            ? "gold"
                            : "red"
                      }
                    >
                      {viewingVendor.approvalStatus === "PENDING"
                        ? "Pending admin approval"
                        : viewingVendor.approvalStatus === "APPROVED"
                          ? "Approved"
                          : "Rejected"}
                    </Tag>
                  </div>
                )}
                {viewingVendor.contactPerson && (
                  <p className="text-sm text-gray-500 mt-1">Contact: {viewingVendor.contactPerson}</p>
                )}
              </div>
            </div>

            {/* Contact Info */}
            <div className="rounded-lg bg-gray-50 p-4">
              <h4 className="text-sm font-semibold text-gray-700 mb-3">Contact Information</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                {viewingVendor.phone && (
                  <div className="flex items-center gap-2">
                    <FiPhone className="text-gray-400" size={16} />
                    <span>{viewingVendor.phone}</span>
                  </div>
                )}
                {viewingVendor.email && (
                  <div className="flex items-center gap-2">
                    <FiMail className="text-gray-400" size={16} />
                    <span>{viewingVendor.email}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Address Info */}
            {(viewingVendor.address || viewingVendor.city) && (
              <div className="rounded-lg bg-gray-50 p-4">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Address</h4>
                <div className="flex items-start gap-2 text-sm text-gray-700">
                  <FiMapPin className="text-gray-400 mt-0.5" size={16} />
                  <div>
                    {viewingVendor.address && <div>{viewingVendor.address}</div>}
                    <div>
                      {viewingVendor.city && <span>{viewingVendor.city}</span>}
                      {viewingVendor.state && <span>, {viewingVendor.state}</span>}
                      {viewingVendor.zipCode && <span> - {viewingVendor.zipCode}</span>}
                    </div>
                    {viewingVendor.country && <div>{viewingVendor.country}</div>}
                  </div>
                </div>
              </div>
            )}

            {/* Tax Info */}
            {(viewingVendor.gstNumber || viewingVendor.panNumber) && (
              <div className="rounded-lg bg-gray-50 p-4">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Tax Information</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  {viewingVendor.gstNumber && (
                    <div>
                      <div className="text-xs text-gray-500">GST Number</div>
                      <div className="font-medium text-gray-900">{viewingVendor.gstNumber}</div>
                    </div>
                  )}
                  {viewingVendor.panNumber && (
                    <div>
                      <div className="text-xs text-gray-500">PAN Number</div>
                      <div className="font-medium text-gray-900">{viewingVendor.panNumber}</div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {(viewingVendor.bankName ||
              viewingVendor.accountHolderName ||
              viewingVendor.accountNumber ||
              viewingVendor.ifscCode) && (
              <div className="rounded-lg bg-gray-50 p-4">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Bank &amp; payment</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  {viewingVendor.bankName && (
                    <div>
                      <div className="text-xs text-gray-500">Bank name</div>
                      <div className="font-medium text-gray-900">{viewingVendor.bankName}</div>
                    </div>
                  )}
                  {viewingVendor.accountHolderName && (
                    <div>
                      <div className="text-xs text-gray-500">Account holder</div>
                      <div className="font-medium text-gray-900">{viewingVendor.accountHolderName}</div>
                    </div>
                  )}
                  {viewingVendor.accountNumber && (
                    <div>
                      <div className="text-xs text-gray-500">Account number</div>
                      <div className="font-medium text-gray-900">{viewingVendor.accountNumber}</div>
                    </div>
                  )}
                  {viewingVendor.ifscCode && (
                    <div>
                      <div className="text-xs text-gray-500">IFSC</div>
                      <div className="font-medium text-gray-900">{viewingVendor.ifscCode}</div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {(viewingVendor.gstCertificateUrl ||
              viewingVendor.cancelledChequeUrl ||
              viewingVendor.agreementQuotationUrl ||
              viewingVendor.panCardUrl) && (
              <div className="rounded-lg bg-gray-50 p-4">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Documents</h4>
                <ul className="space-y-2 text-sm">
                  {viewingVendor.gstCertificateUrl && (
                    <li>
                      <a
                        href={viewingVendor.gstCertificateUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-violet-600 hover:underline"
                      >
                        GST certificate
                      </a>
                    </li>
                  )}
                  {viewingVendor.cancelledChequeUrl && (
                    <li>
                      <a
                        href={viewingVendor.cancelledChequeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-violet-600 hover:underline"
                      >
                        Cancelled cheque
                      </a>
                    </li>
                  )}
                  {viewingVendor.agreementQuotationUrl && (
                    <li>
                      <a
                        href={viewingVendor.agreementQuotationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-violet-600 hover:underline"
                      >
                        Agreement / quotation
                      </a>
                    </li>
                  )}
                  {viewingVendor.panCardUrl && (
                    <li>
                      <a
                        href={viewingVendor.panCardUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-violet-600 hover:underline"
                      >
                        PAN card (PDF or image)
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            )}

            {/* Notes */}
            {viewingVendor.notes && (
              <div className="rounded-lg bg-gray-50 p-4">
                <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                  <FiFileText size={16} />
                  Notes
                </h4>
                <p className="text-sm text-gray-600">{viewingVendor.notes}</p>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-gray-200">
              {isAdmin && viewingVendor.approvalStatus === "PENDING" && (
                <>
                  <button
                    onClick={() => handleVendorApproval(viewingVendor.id, "APPROVED")}
                    disabled={approvingVendorId === viewingVendor.id}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <FiCheck size={16} />
                    {approvingVendorId === viewingVendor.id ? "Updating..." : "Approve"}
                  </button>
                  <button
                    onClick={() => handleVendorApproval(viewingVendor.id, "REJECTED")}
                    disabled={approvingVendorId === viewingVendor.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                  >
                    <FiX size={16} />
                    Reject
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  setViewModalOpen(false)
                  setViewingVendor(null)
                }}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                Close
              </button>
              {canEditVendors && (
                <button
                  onClick={() => {
                    setViewModalOpen(false)
                    openEditModal(viewingVendor)
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <FiEdit2 size={16} />
                  Edit Vendor
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Manage Vendor Types Modal (admin only) */}
      <Modal
        title="Vendor Types"
        open={typesModalOpen}
        onCancel={() => {
          setTypesModalOpen(false)
          typeForm.resetFields()
        }}
        footer={null}
        width={520}
      >
        <div className="mt-4 space-y-6">
          <Form form={typeForm} layout="vertical" onFinish={handleAddVendorType}>
            <Form.Item
              label="Type name"
              name="name"
              rules={[{ required: true, message: "Please enter a type name" }]}
              extra='Saved in uppercase with underscores, e.g. "Electrical Contractor" becomes ELECTRICAL_CONTRACTOR'
            >
              <Input placeholder="e.g. Electrical Contractor" />
            </Form.Item>
            <Form.Item label="Description (optional)" name="description">
              <Input placeholder="e.g. Electrical Contractor" />
            </Form.Item>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={typeSaving}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
              >
                <FiPlus size={16} />
                {typeSaving ? "Adding..." : "Add Type"}
              </button>
            </div>
          </Form>

          <div>
            <h4 className="mb-3 text-sm font-semibold text-gray-700">
              Existing types ({vendorTypeOptions.length})
            </h4>
            {typesLoading ? (
              <Skeleton active paragraph={{ rows: 3 }} />
            ) : vendorTypeOptions.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No vendor types yet" />
            ) : (
              <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {vendorTypeOptions.map((type) => (
                  <li
                    key={type.value}
                    className="flex items-center gap-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2"
                  >
                    <FiTag size={14} className="shrink-0 text-violet-500" />
                    <div className="min-w-0">
                      <p className="m-0 truncate text-sm font-medium text-gray-900">
                        {type.label}
                      </p>
                      <p className="m-0 truncate text-xs text-gray-500">{type.value}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Modal>
    </ParentLayout>
  )
}

export { Vendors }
