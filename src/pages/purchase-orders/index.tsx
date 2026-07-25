/* eslint-disable @typescript-eslint/no-explicit-any */

import { useContext, useEffect, useRef, useState } from "react"
import { useLocation } from "react-router-dom"
import {
  Modal,
  Form,
  Input,
  Select,
  Skeleton,
  Empty,
  InputNumber,
  DatePicker,
  Tooltip,
  Popconfirm,
} from "antd"
import { toast } from "react-hot-toast"
import { ParentLayout } from "../../layout/ParentLayout"
import { Request } from "../../utils/Request"
import { AuthContext } from "../../context/AuthContext"
import { isAdmin, canManagePurchaseOrders, canManageGRN } from "../../utils/roles"
import { getApiErrorMessage } from "../../utils/apiError"
import { UnitSelect } from "../../components/unit-components/UnitSelect"
import { StatusActionButtons, type StatusActionOption } from "../../components/status-actions/StatusActionButtons"
import { PO_TRANSITIONS, GRN_TRANSITIONS, getTransitions } from "../../utils/workflow"
import { openSendToVendorWhatsApp } from "../../utils/purchaseOrderWhatsapp"
import {
  canCreateGRNForPurchaseOrder,
  useGRN,
  validateGRNLines,
  getSubmittableGRNLines,
  isReceivedDateValid,
  type GRN as GRNRecord,
  type GRNItem as GRNLineItem,
  type GRNStatus,
} from "../../hooks/useGRN"
import moment from "moment"
import {
  FiPlus,
  FiSearch,
  FiMoreVertical,
  FiEdit2,
  FiTrash2,
  FiChevronDown,
  FiFileText,
  FiUser,
  FiPhone,
  FiMail,
  FiMapPin,
  FiCalendar,
  FiPrinter,
  FiEye,
  FiPackage,
} from "react-icons/fi"
import { LuClipboardList } from "react-icons/lu"
import { BiRupee } from "react-icons/bi"

// Status configuration — real backend set per ADMIN_MODULE_SPEC.md §2.2: a PO is created
// directly APPROVED (no draft/pending stage), then APPROVED -> SENT -> PARTIALLY_RECEIVED/RECEIVED,
// with CANCELLED reachable from any non-terminal status.
const STATUS_CONFIG: Record<string, { label: string; color: string; bgColor: string; dotColor: string }> = {
  APPROVED: { label: "Approved", color: "text-emerald-700", bgColor: "bg-emerald-50", dotColor: "#10b981" },
  SENT: { label: "Sent", color: "text-blue-700", bgColor: "bg-blue-50", dotColor: "#3b82f6" },
  PARTIALLY_RECEIVED: { label: "Partially Received", color: "text-orange-700", bgColor: "bg-orange-50", dotColor: "#f97316" },
  RECEIVED: { label: "Received", color: "text-violet-700", bgColor: "bg-violet-50", dotColor: "#8b5cf6" },
  CANCELLED: { label: "Cancelled", color: "text-red-700", bgColor: "bg-red-50", dotColor: "#ef4444" },
}

const STATUS_OPTIONS = [
  { label: "Approved", value: "APPROVED", color: "#10b981" },
  { label: "Sent", value: "SENT", color: "#3b82f6" },
  { label: "Partially Received", value: "PARTIALLY_RECEIVED", color: "#f97316" },
  { label: "Received", value: "RECEIVED", color: "#8b5cf6" },
  { label: "Cancelled", value: "CANCELLED", color: "#ef4444" },
]

// Real backend GRN statuses only — badge config for the embedded GRN section below
const GRN_STATUS_BADGE: Record<string, { label: string; color: string; bgColor: string; dotColor: string }> = {
  PENDING: { label: "Pending", color: "text-gray-700", bgColor: "bg-gray-100", dotColor: "#6b7280" },
  COMPLETED: { label: "Completed", color: "text-emerald-700", bgColor: "bg-emerald-50", dotColor: "#10b981" },
  PARTIALLY_RECEIVED: { label: "Partially Received", color: "text-amber-700", bgColor: "bg-amber-50", dotColor: "#f59e0b" },
  REJECTED: { label: "Rejected", color: "text-red-700", bgColor: "bg-red-50", dotColor: "#ef4444" },
}

const renderStatusOption = (label: string, color: string) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <span style={{ 
      width: 8, 
      height: 8, 
      borderRadius: '50%', 
      backgroundColor: color,
      flexShrink: 0
    }} />
    <span>{label}</span>
  </div>
)

const UNIT_OPTIONS = [
  { label: "Pieces", value: "PCS" },
  { label: "Kilograms", value: "KG" },
  { label: "Meters", value: "M" },
  { label: "Square Meters", value: "SQM" },
  { label: "Cubic Meters", value: "CUM" },
  { label: "Liters", value: "L" },
  { label: "Bags", value: "BAGS" },
  { label: "Tons", value: "TONS" },
  { label: "Sets", value: "SETS" },
  { label: "Numbers", value: "NOS" },
  { label: "Running Meters", value: "RM" },
  { label: "Square Feet", value: "SQFT" },
]

interface POItem {
  id?: string
  itemName: string
  description?: string
  quantity: number
  unit: string
  unitPrice: number
  totalPrice?: number
  remarks?: string
}

interface PurchaseOrder {
  id: string
  poNumber?: string
  materialRequestId?: string
  materialRequest?: { id: string; title: string; project?: { id: string; name: string } }
  vendorId?: string
  vendorName: string
  vendorContact?: string
  vendorEmail?: string
  vendorAddress?: string
  // Embedded linked-vendor record (present when vendorId is set) — preferred over the flat
  // manually-entered fields above wherever both exist (§2.1.3)
  vendor?: { id: string; name: string; contactPerson?: string; phone?: string; email?: string; address?: string }
  notes?: string
  expectedDelivery?: string
  status?: string
  items: POItem[]
  createdAt?: string
  createdById?: string
  totalAmount?: number
}

// Prefers the linked vendor record; falls back to the manually-entered one-off vendor
// fields stored directly on the PO — mirrors mobile's PurchaseOrderDetailScreen (§2.1.3)
const getVendorDisplay = (po: PurchaseOrder) => ({
  name: po.vendor?.name || po.vendorName,
  phone: po.vendor?.phone || po.vendorContact,
  email: po.vendor?.email || po.vendorEmail,
  address: po.vendor?.address || po.vendorAddress,
})

interface Project {
  id: string
  name: string
  description?: string
}

interface MaterialRequest {
  id: string
  title: string
  items: any[]
}

interface Vendor {
  id: string
  name: string
  phone?: string
  email?: string
  address?: string
}

// GRN types (GRN, GRNItem, GRNSummaryItem, GRNStatus) come from the shared
// ../../hooks/useGRN module so this page and src/pages/grn/index.tsx stay in sync

const PurchaseOrders = () => {
  const location = useLocation()
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([])
  const [loading, setLoading] = useState(false)
  const { user } = useContext(AuthContext) as any
  // The PO module itself (create/edit/status/delete/items) is admin-only
  const isPOManager = canManagePurchaseOrders(user) || isAdmin(user)
  // GRN actions (create/edit/delete/status-change) are Admin OR Accountant
  const canManageGRNActions = canManageGRN(user)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [createLoading, setCreateLoading] = useState(false)
  const [form] = Form.useForm()
  const [projects, setProjects] = useState<Project[]>([])
  const [projectsLoading, setProjectsLoading] = useState(true)
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [materialRequests, setMaterialRequests] = useState<MaterialRequest[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [vendorsLoading, setVendorsLoading] = useState(false)
  // GRN — data fetching/creation/update/delete/status-change comes from the shared
  // useGRN hook so this stays in sync with src/pages/grn/index.tsx
  const { grns: poGRNs, summary: poSummary, loading: grnListLoading, loadForPurchaseOrder: loadGRNsForPO, clear: clearGRNs, createGRN, updateGRN, deleteGRN, changeGRNStatus } = useGRN()
  const [grnModalOpen, setGrnModalOpen] = useState(false)
  const [grnLoading, setGrnLoading] = useState(false)
  const [grnStatusUpdatingId, setGrnStatusUpdatingId] = useState<string | null>(null)
  const [grnStatusUpdatingTarget, setGrnStatusUpdatingTarget] = useState<string | null>(null)
  const [grnPO, setGrnPO] = useState<PurchaseOrder | null>(null)
  const [grnFormMode, setGrnFormMode] = useState<"list" | "form">("list")
  const [grnItems, setGrnItems] = useState<GRNLineItem[]>([])
  const [existingGRN, setExistingGRN] = useState<GRNRecord | null>(null)
  const [grnForm] = Form.useForm()

  // Items for the form
  const [formItems, setFormItems] = useState<POItem[]>([
    { itemName: "", description: "", quantity: 1, unit: "PCS", unitPrice: 0, remarks: "" }
  ])

  // Filters
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("")

  // Actions
  const [actionMenuPO, setActionMenuPO] = useState<string | null>(null)
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null)
  const [statusUpdatingTarget, setStatusUpdatingTarget] = useState<string | null>(null)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingPO, setEditingPO] = useState<PurchaseOrder | null>(null)
  const [editForm] = Form.useForm()
  const [editFormItems, setEditFormItems] = useState<POItem[]>([])

  // View details
  const [viewModalOpen, setViewModalOpen] = useState(false)
  const [viewingPO, setViewingPO] = useState<PurchaseOrder | null>(null)

  // PUT /:id, item add/edit/delete, and DELETE /:id only succeed while status is APPROVED
  // (there's no draft/pending stage — a PO is created directly APPROVED, §2.2/§2.3)
  const canModifyPO = (po: PurchaseOrder) => (po.status || "").toUpperCase() === "APPROVED"
  const canDeletePO = (po: PurchaseOrder) => (po.status || "").toUpperCase() === "APPROVED"

  const editDisabledReason = (po: PurchaseOrder): string | null => {
    if (!isPOManager) return "Only an Admin can edit purchase orders"
    if (!canModifyPO(po)) return "Only editable while APPROVED (before it's sent to the vendor)"
    return null
  }

  const deleteDisabledReason = (po: PurchaseOrder): string | null => {
    if (!isPOManager) return "Only an Admin can delete purchase orders"
    if (!canDeletePO(po)) return "Only deletable while APPROVED (before it's sent to the vendor)"
    return null
  }

  const handleCloseCreateModal = () => {
    setCreateModalOpen(false)
    form.resetFields()
    setFormItems([{ itemName: "", description: "", quantity: 1, unit: "PCS", unitPrice: 0, remarks: "" }])
  }

  const handleAddItem = () => {
    setFormItems([...formItems, { itemName: "", description: "", quantity: 1, unit: "PCS", unitPrice: 0, remarks: "" }])
  }

  const handleRemoveItem = (index: number) => {
    if (formItems.length > 1) {
      setFormItems(formItems.filter((_, i) => i !== index))
    }
  }

  const handleItemChange = (index: number, field: keyof POItem, value: any) => {
    const newItems = [...formItems]
    newItems[index] = { ...newItems[index], [field]: value }
    if (field === "quantity" || field === "unitPrice") {
      newItems[index].totalPrice = (newItems[index].quantity || 0) * (newItems[index].unitPrice || 0)
    }
    setFormItems(newItems)
  }

  const handleEditAddItem = () => {
    setEditFormItems([...editFormItems, { itemName: "", description: "", quantity: 1, unit: "PCS", unitPrice: 0, remarks: "" }])
  }

  const handleEditRemoveItem = (index: number) => {
    if (editFormItems.length > 1) {
      setEditFormItems(editFormItems.filter((_, i) => i !== index))
    }
  }

  const handleEditItemChange = (index: number, field: keyof POItem, value: any) => {
    const newItems = [...editFormItems]
    newItems[index] = { ...newItems[index], [field]: value }
    if (field === "quantity" || field === "unitPrice") {
      newItems[index].totalPrice = (newItems[index].quantity || 0) * (newItems[index].unitPrice || 0)
    }
    setEditFormItems(newItems)
  }

  const handleMaterialRequestChange = (mrId: string) => {
    const mr = materialRequests.find(m => m.id === mrId)
    if (mr && mr.items) {
      const items: POItem[] = mr.items.map((item: any) => ({
        itemName: item.itemName,
        description: "",
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.estimatedCost || 0,
        totalPrice: (item.quantity || 0) * (item.estimatedCost || 0),
        remarks: item.remarks || "",
      }))
      setFormItems(items)
    }
  }

  const validateItems = (items: POItem[]): boolean => {
    for (const item of items) {
      if (!item.itemName || item.itemName.trim() === "") {
        toast.error("Please fill in all item names")
        return false
      }
      if (!item.quantity || item.quantity <= 0) {
        toast.error("Quantity must be greater than 0")
        return false
      }
    }
    return true
  }

  const openGRNModal = async (po: PurchaseOrder) => {
    if (!canManageGRNActions) {
      toast.error("Only an Admin or Accountant can manage GRNs for this purchase order")
      return
    }
    if (!canCreateGRNForPurchaseOrder(po)) {
      toast.error("GRN can only be created when PO status is SENT, APPROVED, or PARTIALLY_RECEIVED")
      return
    }

    setGrnPO(po)
    setGrnFormMode("list")
    setExistingGRN(null)
    setGrnItems([])
    setGrnModalOpen(true)
    try {
      await loadGRNsForPO(po.id)
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, "Failed to load GRN data for this purchase order"))
    }
  }

  const closeGRNModal = () => {
    setGrnModalOpen(false)
    setGrnPO(null)
    clearGRNs()
    setGrnFormMode("list")
    setGrnItems([])
    setExistingGRN(null)
    grnForm.resetFields()
  }

  // A PO can have multiple partial GRNs — a new one defaults received qty to each
  // item's remaining PENDING quantity (from the summary endpoint), never the full ordered qty
  const startNewGRN = () => {
    if (!poSummary) return
    const items: GRNLineItem[] = poSummary.map((s) => ({
      purchaseOrderItemId: s.itemId,
      itemName: s.itemName,
      unit: s.unit,
      orderedQuantity: s.orderedQuantity,
      receivedQuantity: s.pendingQuantity,
      damagedQuantity: 0,
      remarks: "",
    }))
    setGrnItems(items)
    setExistingGRN(null)
    grnForm.resetFields()
    grnForm.setFieldsValue({ receivedDate: moment(), remarks: "", receivedBy: "" })
    setGrnFormMode("form")
  }

  const startEditGRN = (grn: GRNRecord) => {
    if (grn.status !== "PENDING") {
      toast.error("Only a PENDING GRN can be edited")
      return
    }
    setExistingGRN(grn)
    grnForm.setFieldsValue({
      receivedDate: grn.receivedDate ? moment(grn.receivedDate) : moment(),
      remarks: grn.remarks || "",
      receivedBy: grn.receivedBy || "",
    })
    setGrnItems((grn.items || []).map((it) => {
      const summaryMatch = poSummary?.find((s) => s.itemId === it.purchaseOrderItemId)
      const poItemMatch = grnPO?.items?.find((pi) => pi.id === it.purchaseOrderItemId)
      return {
        purchaseOrderItemId: it.purchaseOrderItemId,
        itemName: summaryMatch?.itemName || poItemMatch?.itemName || "",
        unit: summaryMatch?.unit || poItemMatch?.unit || "",
        orderedQuantity: it.orderedQuantity ?? summaryMatch?.orderedQuantity ?? poItemMatch?.quantity ?? 0,
        receivedQuantity: it.receivedQuantity ?? 0,
        damagedQuantity: it.damagedQuantity ?? 0,
        remarks: it.remarks || "",
      }
    }))
    setGrnFormMode("form")
  }

  const handleGRNItemChange = (index: number, field: keyof GRNLineItem, value: any) => {
    const newItems = [...grnItems]
    newItems[index] = { ...newItems[index], [field]: value }
    setGrnItems(newItems)
  }

  const handleCreateOrUpdateGRN = async (values: any) => {
    if (!grnPO) return
    if (!canManageGRNActions) {
      toast.error("Only an Admin or Accountant can manage GRNs for this purchase order")
      return
    }

    if (!isReceivedDateValid(values.receivedDate ? values.receivedDate.toDate() : null)) {
      toast.error("Received Date must not be more than 1 day in the future or older than 365 days")
      return
    }

    // Rows left at 0/0 received & damaged are dropped before validating and submitting (§3.1.2)
    const submittableItems = getSubmittableGRNLines(grnItems)

    // An edit's own prior contribution is already netted out of the summary's
    // pendingQuantity, so add it back before validating against the max
    const extraAllowance = new Map<string, number>()
    if (existingGRN?.id) {
      existingGRN.items.forEach((it) => {
        extraAllowance.set(it.purchaseOrderItemId, it.receivedQuantity || 0)
      })
    }
    const validationError = validateGRNLines(submittableItems, poSummary, extraAllowance)
    if (validationError) {
      toast.error(validationError)
      return
    }

    try {
      setGrnLoading(true)
      const payload = {
        purchaseOrderId: grnPO.id,
        receivedBy: values.receivedBy,
        receivedDate: values.receivedDate?.toISOString(),
        remarks: values.remarks || "",
        items: submittableItems.map((item) => ({
          purchaseOrderItemId: item.purchaseOrderItemId,
          receivedQuantity: item.receivedQuantity || 0,
          damagedQuantity: item.damagedQuantity || 0,
          remarks: item.remarks || "",
        })),
      }

      if (existingGRN?.id) {
        await updateGRN(existingGRN.id, payload)
        toast.success("GRN updated successfully")
      } else {
        await createGRN(payload)
        toast.success("GRN created successfully")
      }

      await loadGRNsForPO(grnPO.id)
      setGrnFormMode("list")
      setExistingGRN(null)
      setGrnItems([])
      grnForm.resetFields()
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, existingGRN?.id ? "Failed to update GRN" : "Failed to create GRN"))
    } finally {
      setGrnLoading(false)
    }
  }

  const handleDeleteGRN = async (grn: GRNRecord) => {
    if (!canManageGRNActions) {
      toast.error("Only an Admin or Accountant can delete a GRN")
      return
    }
    try {
      await deleteGRN(grn.id)
      toast.success("GRN deleted")
      if (grnPO) await loadGRNsForPO(grnPO.id)
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, "Failed to delete GRN"))
    }
  }

  const handleChangeGRNStatus = async (grn: GRNRecord, status: string) => {
    if (!canManageGRNActions) {
      toast.error("Only an Admin or Accountant can change a GRN's status")
      return
    }
    try {
      setGrnStatusUpdatingId(grn.id)
      setGrnStatusUpdatingTarget(status)
      await changeGRNStatus(grn.id, status as GRNStatus)
      toast.success("GRN status updated")
      if (grnPO) await loadGRNsForPO(grnPO.id)
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, "Failed to update GRN status"))
    } finally {
      setGrnStatusUpdatingId(null)
      setGrnStatusUpdatingTarget(null)
    }
  }

  const handleCreatePO = async (values: any) => {
    if (!isPOManager) {
      toast.error("Only an Admin can create purchase orders")
      return
    }
    try {
      if (!selectedProject) {
        toast.error("Please select a project first")
        return
      }
      if (!validateItems(formItems)) return

      setCreateLoading(true)

      // Create only ever links a system vendor (§2.1.2) — manual one-off vendor entry is Edit-only
      await Request.post("/v1/api/purchase-orders", {
        materialRequestId: values.materialRequestId,
        vendorId: values.vendorId,
        notes: values.notes,
        expectedDelivery: values.expectedDelivery?.toISOString(),
        items: formItems.map(item => ({
          itemName: item.itemName,
          description: item.description || "",
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unitPrice || 0,
          remarks: item.remarks || "",
        })),
      })
      await getPurchaseOrdersByProject(selectedProject.id, statusFilter)
      handleCloseCreateModal()
      toast.success("Purchase order created successfully")
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, "Failed to create purchase order"))
    } finally {
      setCreateLoading(false)
    }
  }

  const getProjects = async () => {
    setProjectsLoading(true)
    try {
      const response = await Request.get("/v1/api/projects/all")
      setProjects(response.data || [])
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, "Failed to load projects"))
    } finally {
      setProjectsLoading(false)
    }
  }

  const getVendors = async () => {
    setVendorsLoading(true)
    try {
      const response = await Request.get("/v1/api/vendors/active")
      setVendors(response.data || [])
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, "Failed to load vendors"))
    } finally {
      setVendorsLoading(false)
    }
  }

  // Only APPROVED material requests may be linked to a new PO
  const getApprovedMaterialRequests = async (projectId: string) => {
    try {
      const response = await Request.get(`/v1/api/material-requests?projectId=${projectId}&status=APPROVED`)
      setMaterialRequests(response.data || [])
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, "Failed to load approved material requests"))
    }
  }

  // GET /purchase-orders does not support a projectId filter — fetch the full
  // (optionally status-filtered) list and scope to the project client-side via
  // each PO's nested materialRequest.project.id
  const getPurchaseOrdersByProject = async (projectId: string, status?: string) => {
    if (!projectId) return
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (status) params.append("status", status)
      const query = params.toString()
      const response = await Request.get(`/v1/api/purchase-orders${query ? `?${query}` : ""}`)
      const all: PurchaseOrder[] = response.data || []
      const scoped = all.filter((po: any) => po.materialRequest?.project?.id === projectId)
      setPurchaseOrders(scoped)
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, "Failed to load purchase orders"))
    } finally {
      setLoading(false)
    }
  }

  const handleSelectProject = async (projectId: string) => {
    const project = projects.find((p) => p.id === projectId)
    if (project) {
      setSelectedProject(project)
      await Promise.all([
        getPurchaseOrdersByProject(projectId, statusFilter),
        getApprovedMaterialRequests(projectId)
      ])
    }
  }

  // Re-query with the documented ?status= filter whenever it changes
  useEffect(() => {
    if (selectedProject) {
      getPurchaseOrdersByProject(selectedProject.id, statusFilter)
    }
  }, [statusFilter])

  const handleUpdateStatus = async (poId: string, status: string) => {
    if (!isPOManager) {
      toast.error("Only an Admin can change a purchase order's status")
      return
    }
    setStatusUpdatingId(poId)
    setStatusUpdatingTarget(status)
    try {
      const response: any = await Request.patch(`/v1/api/purchase-orders/${poId}/status`, { status })
      const updated = response?.data
      setPurchaseOrders((prev) =>
        prev.map((po) => (po.id === poId ? (updated ? { ...po, ...updated } : { ...po, status }) : po))
      )
      toast.success("Status updated")
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, "Failed to update status"))
    } finally {
      setStatusUpdatingId(null)
      setStatusUpdatingTarget(null)
    }
  }

  // "Send to Vendor" (APPROVED -> SENT): opens a pre-filled WhatsApp chat and only marks the
  // PO SENT once that link has opened successfully — mirrors mobile's WhatsApp flow (§2.6).
  const handleSendToVendor = async (po: PurchaseOrder) => {
    if (!isPOManager) {
      toast.error("Only an Admin can change a purchase order's status")
      return
    }
    const vendor = getVendorDisplay(po)
    if (!vendor.phone) {
      toast.error("This vendor has no phone number on file — add one before sending")
      return
    }
    const opened = openSendToVendorWhatsApp(
      {
        id: po.id,
        poNumber: po.poNumber,
        projectName: po.materialRequest?.project?.name,
        expectedDelivery: po.expectedDelivery,
        items: po.items.map((item) => ({
          itemName: item.itemName,
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unitPrice,
        })),
      },
      vendor.phone
    )
    if (!opened) {
      toast.error("Could not open WhatsApp — check the vendor's phone number")
      return
    }
    await handleUpdateStatus(po.id, "SENT")
  }

  // Renders the "Send to Vendor" transition with the WhatsApp flow above instead of the
  // default confirm-then-PATCH behavior every other transition uses.
  const renderPOStatusCustom = (opt: StatusActionOption, po: PurchaseOrder) => {
    if (opt.special !== "whatsapp") return undefined
    const disabled = !!opt.disabled || statusUpdatingId === po.id
    return (
      <Tooltip title={opt.disabled ? opt.disabledReason : undefined}>
        <Popconfirm
          title="Send to Vendor?"
          description="This opens WhatsApp with a pre-filled message. The order is marked Sent once WhatsApp opens."
          onConfirm={() => handleSendToVendor(po)}
          okText="Open WhatsApp"
          disabled={disabled}
        >
          <button
            type="button"
            disabled={disabled}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {statusUpdatingId === po.id && statusUpdatingTarget === "SENT" ? "..." : opt.label}
          </button>
        </Popconfirm>
      </Tooltip>
    )
  }

  const handleDeletePO = async (po: PurchaseOrder) => {
    const reason = deleteDisabledReason(po)
    if (reason) {
      toast.error(reason)
      return
    }
    try {
      await Request.delete(`/v1/api/purchase-orders/${po.id}`)
      setPurchaseOrders((prev) => prev.filter((p) => p.id !== po.id))
      toast.success("Purchase order deleted")
      setActionMenuPO(null)
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, "Failed to delete purchase order"))
    }
  }

  const openEditModal = (po: PurchaseOrder) => {
    const reason = editDisabledReason(po)
    if (reason) {
      toast.error(reason)
      return
    }
    setEditingPO(po)
    editForm.setFieldsValue({
      vendorName: po.vendorName,
      vendorContact: po.vendorContact,
      vendorEmail: po.vendorEmail,
      vendorAddress: po.vendorAddress,
      notes: po.notes,
      expectedDelivery: po.expectedDelivery ? moment(po.expectedDelivery) : null,
    })
    setEditFormItems(po.items.map(item => ({
      id: item.id,
      itemName: item.itemName,
      description: item.description || "",
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unitPrice,
      totalPrice: (item.quantity || 0) * (item.unitPrice || 0),
      remarks: item.remarks || "",
    })))
    setEditModalOpen(true)
    setActionMenuPO(null)
  }

  const openViewModal = (po: PurchaseOrder) => {
    setViewingPO(po)
    setViewModalOpen(true)
    setActionMenuPO(null)
  }

  const handleEditPO = async (values: any) => {
    if (!editingPO) return
    const reason = editDisabledReason(editingPO)
    if (reason) {
      toast.error(reason)
      return
    }
    if (!validateItems(editFormItems)) return

    try {
      // PUT /:id only succeeds while APPROVED and does not accept an items array or a status
      // field — item changes go through the dedicated item endpoints below, and status only
      // ever changes via the transition actions (PATCH .../status)
      await Request.put(`/v1/api/purchase-orders/${editingPO.id}`, {
        vendorName: values.vendorName,
        vendorContact: values.vendorContact,
        vendorEmail: values.vendorEmail,
        vendorAddress: values.vendorAddress,
        notes: values.notes,
        expectedDelivery: values.expectedDelivery?.toISOString(),
      })

      const originalItems = editingPO.items || []
      const originalById = new Map(originalItems.map((item) => [item.id, item]))
      const editedIds = new Set(editFormItems.filter((item) => item.id).map((item) => item.id))

      const newItems = editFormItems.filter((item) => !item.id)
      const changedItems = editFormItems.filter((item) => {
        if (!item.id) return false
        const original = originalById.get(item.id)
        if (!original) return false
        return (
          original.itemName !== item.itemName ||
          (original.description || "") !== (item.description || "") ||
          original.quantity !== item.quantity ||
          original.unit !== item.unit ||
          original.unitPrice !== item.unitPrice ||
          (original.remarks || "") !== (item.remarks || "")
        )
      })
      const removedItems = originalItems.filter((item) => item.id && !editedIds.has(item.id))

      await Promise.all([
        ...newItems.map((item) =>
          Request.post(`/v1/api/purchase-orders/${editingPO.id}/items`, {
            itemName: item.itemName,
            description: item.description || "",
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice || 0,
            remarks: item.remarks || "",
          })
        ),
        ...changedItems.map((item) =>
          Request.put(`/v1/api/purchase-orders/items/${item.id}`, {
            itemName: item.itemName,
            description: item.description || "",
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice || 0,
            remarks: item.remarks || "",
          })
        ),
        ...removedItems.map((item) => Request.delete(`/v1/api/purchase-orders/items/${item.id}`)),
      ])

      // Re-fetch the canonical record so local state reflects backend-assigned item ids/totals
      const refreshed: any = await Request.get(`/v1/api/purchase-orders/${editingPO.id}`)
      const updatedPO = refreshed?.data
      setPurchaseOrders((prev) =>
        prev.map((po) =>
          po.id === editingPO.id
            ? (updatedPO || {
                ...po,
                ...values,
                expectedDelivery: values.expectedDelivery?.toISOString(),
                items: editFormItems,
                totalAmount: editFormItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0),
              })
            : po
        )
      )
      toast.success("Purchase order updated")
      setEditModalOpen(false)
      setEditingPO(null)
      editForm.resetFields()
      setEditFormItems([])
    } catch (error) {
      console.log(error)
      toast.error(getApiErrorMessage(error, "Failed to update purchase order"))
    }
  }

  const handlePrint = (po: PurchaseOrder) => {
    // Open print-friendly view
    const printWindow = window.open('', '_blank')
    if (printWindow) {
      const totalAmount = po.items?.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0) || 0
      printWindow.document.write(`
        <html>
          <head>
            <title>Purchase Order - ${po.poNumber || po.id}</title>
            <style>
              body { font-family: Arial, sans-serif; padding: 40px; }
              .header { text-align: center; margin-bottom: 30px; }
              .po-number { font-size: 24px; font-weight: bold; }
              .vendor-info { margin-bottom: 20px; }
              .vendor-info h3 { margin-bottom: 10px; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; }
              th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
              th { background-color: #f5f5f5; }
              .total-row { font-weight: bold; background-color: #f9f9f9; }
              .notes { margin-top: 30px; padding: 15px; background-color: #f9f9f9; border-radius: 5px; }
              @media print { body { padding: 20px; } }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="po-number">PURCHASE ORDER</div>
              <div>${po.poNumber || `PO-${po.id.slice(0, 8)}`}</div>
              <div>Date: ${moment(po.createdAt).format('MMM DD, YYYY')}</div>
            </div>
            <div class="vendor-info">
              <h3>Vendor Details</h3>
              <p><strong>${po.vendorName}</strong></p>
              ${po.vendorAddress ? `<p>${po.vendorAddress}</p>` : ''}
              ${po.vendorContact ? `<p>Phone: ${po.vendorContact}</p>` : ''}
              ${po.vendorEmail ? `<p>Email: ${po.vendorEmail}</p>` : ''}
            </div>
            ${po.expectedDelivery ? `<p><strong>Expected Delivery:</strong> ${moment(po.expectedDelivery).format('MMM DD, YYYY')}</p>` : ''}
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Item</th>
                  <th>Quantity</th>
                  <th>Unit</th>
                  <th>Unit Price</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                ${po.items?.map((item, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td>${item.itemName}</td>
                    <td>${item.quantity}</td>
                    <td>${item.unit}</td>
                    <td>₹${item.unitPrice.toLocaleString()}</td>
                    <td>₹${(item.quantity * item.unitPrice).toLocaleString()}</td>
                  </tr>
                `).join('')}
                <tr class="total-row">
                  <td colspan="5" style="text-align: right;">Grand Total</td>
                  <td>₹${totalAmount.toLocaleString()}</td>
                </tr>
              </tbody>
            </table>
            ${po.notes ? `<div class="notes"><strong>Notes:</strong><br/>${po.notes}</div>` : ''}
          </body>
        </html>
      `)
      printWindow.document.close()
      printWindow.print()
    }
    setActionMenuPO(null)
  }

  useEffect(() => {
    getProjects()
    getVendors()
  }, [])

  // Consume the "Generate PO" cross-link from Material Requests (navigate(..., { state })) —
  // auto-select the project and open the Create modal pre-filled with that request's items.
  const consumedNavStateRef = useRef(false)
  useEffect(() => {
    if (consumedNavStateRef.current) return
    const state = location.state as { materialRequest?: { id: string; items?: any[] }; projectId?: string } | null
    if (!state?.projectId || projects.length === 0) return
    consumedNavStateRef.current = true
    ;(async () => {
      await handleSelectProject(state.projectId as string)
      if (state.materialRequest) {
        form.setFieldsValue({ materialRequestId: state.materialRequest.id })
        if (state.materialRequest.items) {
          setFormItems(
            state.materialRequest.items.map((item: any) => ({
              itemName: item.itemName,
              description: "",
              quantity: item.quantity,
              unit: item.unit,
              unitPrice: item.estimatedCost || 0,
              totalPrice: (item.quantity || 0) * (item.estimatedCost || 0),
              remarks: item.remarks || "",
            }))
          )
        }
        setCreateModalOpen(true)
      }
    })()
    // Intentionally only re-runs once projects finish loading — consumedNavStateRef guards
    // against re-firing, and location/form/handleSelectProject are stable for this purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects.length])

  // Filter POs
  const filteredPOs = purchaseOrders.filter((po) => {
    const matchesSearch =
      !searchTerm ||
      po.vendorName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      po.poNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      po.items?.some(item => item.itemName?.toLowerCase().includes(searchTerm.toLowerCase()))

    const matchesStatus = !statusFilter || po.status?.toUpperCase() === statusFilter

    return matchesSearch && matchesStatus
  })

  const formatDate = (date?: string) => (date ? moment(date).format("MMM DD, YYYY") : "—")
  const formatCurrency = (value?: number) =>
    value !== undefined ? Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value) : "—"

  // Stats
  const totalPOs = purchaseOrders.length
  const sentPOs = purchaseOrders.filter((po) => po.status?.toUpperCase() === "SENT").length
  const approvedPOs = purchaseOrders.filter((po) => po.status?.toUpperCase() === "APPROVED").length
  const totalValue = purchaseOrders.reduce((sum, po) => {
    const poTotal = po.items?.reduce((itemSum, item) => itemSum + (item.quantity * item.unitPrice), 0) || 0
    return sum + poTotal
  }, 0)

  const renderItemsForm = (
    items: POItem[],
    onChange: (index: number, field: keyof POItem, value: any) => void,
    onAdd: () => void,
    onRemove: (index: number) => void
  ) => (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700">Items</label>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1 text-sm font-medium text-violet-600 hover:text-violet-700"
        >
          <FiPlus size={16} />
          Add Item
        </button>
      </div>
      
      {/* Items Table */}
      <div className="border border-gray-200 rounded-lg overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Item Name *</th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-32">Description</th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-20">Qty *</th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-28">Unit</th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-28">Unit Price</th>
              <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase w-28">Total</th>
              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-32">Remarks</th>
              <th className="px-2 py-2 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 max-h-[280px] overflow-y-auto">
            {items.map((item, index) => (
              <tr key={index} className="bg-white">
                <td className="px-2 py-2">
                  <Input
                    placeholder="Item Name"
                    value={item.itemName}
                    onChange={(e) => onChange(index, "itemName", e.target.value)}
                    size="small"
                  />
                </td>
                <td className="px-2 py-2">
                  <Input
                    placeholder="Description"
                    value={item.description}
                    onChange={(e) => onChange(index, "description", e.target.value)}
                    size="small"
                  />
                </td>
                <td className="px-2 py-2">
                  <InputNumber
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(val) => onChange(index, "quantity", val || 1)}
                    min={1}
                    className="w-full"
                    size="small"
                  />
                </td>
                <td className="px-2 py-2">
                  <UnitSelect
                    value={item.unit}
                    onChange={(val) => onChange(index, "unit", val || "")}
                    className="w-full"
                    size="small"
                  />
                </td>
                <td className="px-2 py-2">
                  <InputNumber
                    placeholder="Price"
                    value={item.unitPrice}
                    onChange={(val) => onChange(index, "unitPrice", val || 0)}
                    min={0}
                    className="w-full"
                    size="small"
                    formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                    parser={(value) => value?.replace(/,/g, '') as unknown as number}
                  />
                </td>
                <td className="px-2 py-2 text-right text-sm font-medium text-gray-700">
                  {formatCurrency((item.quantity || 0) * (item.unitPrice || 0))}
                </td>
                <td className="px-2 py-2">
                  <Input
                    placeholder="Remarks"
                    value={item.remarks}
                    onChange={(e) => onChange(index, "remarks", e.target.value)}
                    size="small"
                  />
                </td>
                <td className="px-2 py-2">
                  {items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => onRemove(index)}
                      className="p-1 rounded text-red-500 hover:bg-red-50 hover:text-red-700 transition-colors"
                    >
                      <FiTrash2 size={14} />
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-gray-50">
            <tr>
              <td colSpan={5} className="px-3 py-2 text-right text-sm font-medium text-gray-700">Grand Total:</td>
              <td className="px-2 py-2 text-right text-base font-bold text-indigo-600">
                {formatCurrency(items.reduce((sum, item) => sum + ((item.quantity || 0) * (item.unitPrice || 0)), 0))}
              </td>
              <td colSpan={2}></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )

  return (
    <ParentLayout title="Purchase Orders">
      <div className="flex flex-col gap-6">
        {/* Page Header */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50">
                <LuClipboardList className="text-indigo-600" size={24} />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Purchase Orders</h1>
                <p className="text-sm text-gray-500">Select a project to view and manage purchase orders</p>
              </div>
            </div>

            {/* Project Selector */}
            <div className="flex items-center gap-3">
              <Select
                placeholder="Select a project..."
                value={selectedProject?.id}
                onChange={handleSelectProject}
                loading={projectsLoading}
                className="w-64"
                size="large"
                showSearch
                filterOption={(input, option) =>
                  (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
                }
                options={projects.map((p) => ({ label: p.name, value: p.id }))}
                suffixIcon={<FiChevronDown className="text-gray-400" />}
              />
              {selectedProject && isPOManager && (
                <button
                  onClick={() => setCreateModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <FiPlus size={18} />
                  New PO
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Content Area */}
        {!selectedProject ? (
          <div className="rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <div className="text-center">
                  <p className="text-gray-500">Select a project to view purchase orders</p>
                  <p className="text-sm text-gray-400 mt-1">Choose a project from the dropdown above</p>
                </div>
              }
            />
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100">
                    <FiFileText className="text-gray-600" size={20} />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-900">{totalPOs}</p>
                    <p className="text-xs text-gray-500">Total POs</p>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                    <span className="h-3 w-3 rounded-full bg-blue-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-blue-600">{sentPOs}</p>
                    <p className="text-xs text-gray-500">Sent</p>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50">
                    <span className="h-3 w-3 rounded-full bg-emerald-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-emerald-600">{approvedPOs}</p>
                    <p className="text-xs text-gray-500">Approved</p>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50">
                    <BiRupee className="text-indigo-600" size={20} />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-indigo-600">{formatCurrency(totalValue)}</p>
                    <p className="text-xs text-gray-500">Total Value</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-md">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <Input
                  placeholder="Search by vendor, PO number, or items..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-10 pl-10 rounded-lg border-gray-200"
                  allowClear
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={statusFilter || undefined}
                  onChange={setStatusFilter}
                  placeholder="Status"
                  className="w-36"
                  allowClear
                  options={STATUS_OPTIONS.map((s) => ({
                    label: renderStatusOption(s.label, s.color),
                    value: s.value,
                  }))}
                />
                {(searchTerm || statusFilter) && (
                  <button
                    onClick={() => {
                      setSearchTerm("")
                      setStatusFilter("")
                    }}
                    className="text-sm font-medium text-violet-600 hover:text-violet-700"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* PO List */}
            {loading ? (
              <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                <Skeleton active paragraph={{ rows: 5 }} />
              </div>
            ) : filteredPOs.length === 0 ? (
              <div className="rounded-xl border border-gray-200 bg-white py-16 shadow-sm">
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={searchTerm || statusFilter ? "No purchase orders match your filters" : "No purchase orders yet"}
                >
                  {isPOManager && !searchTerm && !statusFilter && (
                    <button
                      onClick={() => setCreateModalOpen(true)}
                      className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                    >
                      <FiPlus size={16} />
                      Create first PO
                    </button>
                  )}
                </Empty>
              </div>
            ) : (
              <div className="space-y-3">
                {/* PO Count Header */}
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-500">
                    {filteredPOs.length} purchase order{filteredPOs.length !== 1 ? "s" : ""}
                  </span>
                </div>

                {/* PO Cards */}
                {filteredPOs.map((po) => {
                  const statusConfig = STATUS_CONFIG[po.status?.toUpperCase() || "APPROVED"] || STATUS_CONFIG.APPROVED
                  const totalAmount = po.items?.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0) || 0
                  const vendorDisplay = getVendorDisplay(po)

                  return (
                    <div
                      key={po.id}
                      className="rounded-xl border border-gray-200 bg-white shadow-sm transition-all hover:shadow-md"
                    >
                      {/* PO Header */}
                      <div className="flex items-start gap-4 p-4">
                        {/* Icon */}
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50">
                          <LuClipboardList className="text-indigo-600" size={20} />
                        </div>

                        {/* PO Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <h3 className="text-base font-semibold text-gray-900">
                                  {po.poNumber || `PO-${po.id.slice(0, 8)}`}
                                </h3>
                                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${statusConfig.bgColor} ${statusConfig.color}`}>
                                  <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: statusConfig.dotColor, display: 'inline-block' }} />
                                  {statusConfig.label}
                                </span>
                              </div>
                              <p className="mt-1 text-sm text-gray-600">
                                <span className="font-medium">{vendorDisplay.name}</span>
                                {vendorDisplay.phone && <span className="text-gray-400 ml-2">• {vendorDisplay.phone}</span>}
                              </p>
                            </div>

                            {/* Actions Menu */}
                            <div className="relative shrink-0">
                              <button
                                onClick={() => setActionMenuPO(actionMenuPO === po.id ? null : po.id)}
                                className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                              >
                                <FiMoreVertical size={18} />
                              </button>
                              {actionMenuPO === po.id && (
                                <>
                                  <div className="fixed inset-0 z-10" onClick={() => setActionMenuPO(null)} />
                                  <div className="absolute right-0 top-9 z-20 w-44 rounded-xl border border-gray-200 bg-white py-2 shadow-xl">
                                    <button
                                      onClick={() => openViewModal(po)}
                                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50"
                                    >
                                      <FiEye size={16} className="text-gray-400" />
                                      View Details
                                    </button>
                                    <button
                                      onClick={() => handlePrint(po)}
                                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50"
                                    >
                                      <FiPrinter size={16} className="text-gray-400" />
                                      Print PO
                                    </button>
                                    {canManageGRNActions && (
                                      <button
                                        onClick={() => openGRNModal(po)}
                                        disabled={!canCreateGRNForPurchaseOrder(po)}
                                        title={!canCreateGRNForPurchaseOrder(po) ? "GRN can only be recorded while SENT, APPROVED, or PARTIALLY_RECEIVED" : undefined}
                                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                                      >
                                        <FiPackage size={16} className="text-gray-400" />
                                        Record GRN
                                      </button>
                                    )}
                                    <Tooltip title={editDisabledReason(po)} placement="left">
                                      <button
                                        onClick={() => openEditModal(po)}
                                        disabled={!!editDisabledReason(po)}
                                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                                      >
                                        <FiEdit2 size={16} className="text-gray-400" />
                                        Edit PO
                                      </button>
                                    </Tooltip>
                                    <div className="my-1 border-t border-gray-100" />
                                    <Tooltip title={deleteDisabledReason(po)} placement="left">
                                      <button
                                        onClick={() => handleDeletePO(po)}
                                        disabled={!!deleteDisabledReason(po)}
                                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                                      >
                                        <FiTrash2 size={16} />
                                        Delete PO
                                      </button>
                                    </Tooltip>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Items Preview */}
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-gray-500">{po.items?.length || 0} items:</span>
                            {po.items?.slice(0, 3).map((item, idx) => (
                              <span key={idx} className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-700">
                                {item.itemName}
                                <span className="text-gray-400">×{item.quantity}</span>
                              </span>
                            ))}
                            {(po.items?.length || 0) > 3 && (
                              <span className="text-xs text-gray-400">+{(po.items?.length || 0) - 3} more</span>
                            )}
                          </div>

                          {/* PO Meta Info */}
                          <div className="mt-4 flex flex-wrap items-center gap-3">
                            {/* Total Amount */}
                            <div className="flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-1.5">
                              <BiRupee className="text-indigo-600" size={16} />
                              <span className="text-sm font-semibold text-indigo-700">{formatCurrency(totalAmount)}</span>
                            </div>

                            {/* Expected Delivery */}
                            {po.expectedDelivery && (
                              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                                <FiCalendar size={14} />
                                Expected: {formatDate(po.expectedDelivery)}
                              </div>
                            )}

                            {/* Created Date */}
                            <div className="text-xs text-gray-500">
                              Created {formatDate(po.createdAt)}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* PO Footer - Status Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-gray-50/50 px-4 py-3">
                        <div className="flex items-center gap-2">
                          {/* Contextual status actions — only the valid next-states for the current status (§2.2) */}
                          <StatusActionButtons
                            options={getTransitions(PO_TRANSITIONS, po.status).map((t) => ({
                              ...t,
                              disabled: !isPOManager,
                              disabledReason: "Only an Admin can change a purchase order's status",
                            }))}
                            updatingStatus={statusUpdatingId === po.id ? statusUpdatingTarget : undefined}
                            onTransition={(status) => handleUpdateStatus(po.id, status)}
                            renderCustom={(opt) => renderPOStatusCustom(opt, po)}
                            emptyText="No further actions"
                          />
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handlePrint(po)}
                            className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                          >
                            <FiPrinter size={14} />
                            Print
                          </button>
                          <button
                            onClick={() => openViewModal(po)}
                            className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                          >
                            <FiEye size={14} />
                            View
                          </button>
                          {canManageGRNActions && (
                            <Tooltip title={!canCreateGRNForPurchaseOrder(po) ? "GRN can only be recorded while SENT, APPROVED, or PARTIALLY_RECEIVED" : undefined}>
                              <button
                                onClick={() => openGRNModal(po)}
                                disabled={!canCreateGRNForPurchaseOrder(po)}
                                className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
                              >
                                <FiPackage size={14} />
                                GRN
                              </button>
                            </Tooltip>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Create PO Modal */}
      <Modal
        title="Create Purchase Order"
        open={createModalOpen}
        onCancel={handleCloseCreateModal}
        footer={null}
        width={1000}
      >
        <Form form={form} layout="vertical" onFinish={handleCreatePO} className="mt-4">
          {/* Link to Material Request — required, and restricted to APPROVED requests */}
          <Form.Item
            label="Material Request"
            name="materialRequestId"
            rules={[{ required: true, message: "Please select an approved material request" }]}
          >
            <Select
              placeholder="Select an approved material request to auto-fill items"
              options={materialRequests.map((mr) => ({ label: mr.title, value: mr.id }))}
              onChange={handleMaterialRequestChange}
              notFoundContent={materialRequests.length === 0 ? "No approved material requests for this project" : undefined}
            />
          </Form.Item>

          {/* Vendor Information — Create only allows picking a system vendor; manual one-off
              vendor entry is reserved for Edit (mirrors mobile's CreatePurchaseOrderScreen, §2.1.2) */}
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 mb-4">
            <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <FiUser size={16} />
              Vendor Information
            </h4>

            <Form.Item
              label="Vendor"
              name="vendorId"
              rules={[{ required: true, message: "Please select a vendor" }]}
            >
              <Select
                placeholder="Select an active vendor"
                loading={vendorsLoading}
                showSearch
                filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
                options={vendors.map((v) => ({ label: v.name, value: v.id }))}
                notFoundContent={vendors.length === 0 ? "No active/approved vendors found" : undefined}
              />
            </Form.Item>

            <Form.Item label="Expected Delivery" name="expectedDelivery" className="mb-0 mt-4">
              <DatePicker className="w-full" placeholder="Select expected delivery date" />
            </Form.Item>
          </div>

          {renderItemsForm(formItems, handleItemChange, handleAddItem, handleRemoveItem)}

          <Form.Item label="Notes" name="notes" className="mt-4">
            <Input.TextArea rows={2} placeholder="Additional notes or terms" />
          </Form.Item>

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
              {createLoading ? "Creating..." : "Create Purchase Order"}
            </button>
          </div>
        </Form>
      </Modal>

      {/* Edit PO Modal */}
      <Modal
        title="Edit Purchase Order"
        open={editModalOpen}
        onCancel={() => {
          setEditModalOpen(false)
          setEditingPO(null)
          editForm.resetFields()
          setEditFormItems([])
        }}
        footer={null}
        width={1000}
      >
        <Form form={editForm} layout="vertical" onFinish={handleEditPO} className="mt-4">
          {/* Vendor Information */}
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 mb-4">
            <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <FiUser size={16} />
              Vendor Information
            </h4>
            <div className="grid grid-cols-2 gap-4">
              <Form.Item label="Vendor Name" name="vendorName" rules={[{ required: true, message: "Please enter vendor name" }]}>
                <Input placeholder="Enter vendor name" prefix={<FiUser className="text-gray-400" size={14} />} />
              </Form.Item>
              <Form.Item label="Contact Number" name="vendorContact">
                <Input placeholder="Enter contact number" prefix={<FiPhone className="text-gray-400" size={14} />} />
              </Form.Item>
              <Form.Item label="Email" name="vendorEmail">
                <Input placeholder="Enter email address" prefix={<FiMail className="text-gray-400" size={14} />} />
              </Form.Item>
              <Form.Item label="Expected Delivery" name="expectedDelivery">
                <DatePicker className="w-full" placeholder="Select expected delivery date" />
              </Form.Item>
            </div>
            {/* Status is intentionally not editable here — it only ever changes via the
                transition actions (list/view), never through this general edit form (§2.2) */}
            <Form.Item label="Address" name="vendorAddress" className="mb-0">
              <Input.TextArea rows={2} placeholder="Enter vendor address" />
            </Form.Item>
          </div>

          {renderItemsForm(editFormItems, handleEditItemChange, handleEditAddItem, handleEditRemoveItem)}

          <Form.Item label="Notes" name="notes" className="mt-4">
            <Input.TextArea rows={2} placeholder="Additional notes or terms" />
          </Form.Item>

          <div className="flex justify-end gap-3 pt-4 mt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={() => {
                setEditModalOpen(false)
                setEditingPO(null)
                editForm.resetFields()
                setEditFormItems([])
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
        title="Purchase Order Details"
        open={viewModalOpen}
        onCancel={() => {
          setViewModalOpen(false)
          setViewingPO(null)
        }}
        footer={null}
        width={800}
      >
        {viewingPO && (
          <div className="mt-4 space-y-6">
            {/* Header Info */}
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-bold text-gray-900">{viewingPO.poNumber || `PO-${viewingPO.id.slice(0, 8)}`}</h3>
                <p className="text-sm text-gray-500">Created {formatDate(viewingPO.createdAt)}</p>
              </div>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${STATUS_CONFIG[viewingPO.status?.toUpperCase() || "APPROVED"]?.bgColor} ${STATUS_CONFIG[viewingPO.status?.toUpperCase() || "APPROVED"]?.color}`}>
                <span className={`h-2 w-2 rounded-full ${STATUS_CONFIG[viewingPO.status?.toUpperCase() || "APPROVED"]?.dotColor}`} />
                {STATUS_CONFIG[viewingPO.status?.toUpperCase() || "APPROVED"]?.label}
              </span>
            </div>

            {/* Contextual status actions — mirrors mobile's PurchaseOrderDetailScreen (§2.2) */}
            <div className="rounded-lg border border-gray-200 p-3">
              <StatusActionButtons
                options={getTransitions(PO_TRANSITIONS, viewingPO.status).map((t) => ({
                  ...t,
                  disabled: !isPOManager,
                  disabledReason: "Only an Admin can change a purchase order's status",
                }))}
                updatingStatus={statusUpdatingId === viewingPO.id ? statusUpdatingTarget : undefined}
                onTransition={(status) => handleUpdateStatus(viewingPO.id, status)}
                renderCustom={(opt) => renderPOStatusCustom(opt, viewingPO)}
                emptyText="No further status actions available"
              />
            </div>

            {/* Vendor Info */}
            <div className="rounded-lg bg-gray-50 p-4">
              <h4 className="text-sm font-semibold text-gray-700 mb-3">Vendor Details</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <FiUser className="text-gray-400" size={16} />
                  <span className="font-medium">{getVendorDisplay(viewingPO).name}</span>
                </div>
                {getVendorDisplay(viewingPO).phone && (
                  <div className="flex items-center gap-2">
                    <FiPhone className="text-gray-400" size={16} />
                    <span>{getVendorDisplay(viewingPO).phone}</span>
                  </div>
                )}
                {getVendorDisplay(viewingPO).email && (
                  <div className="flex items-center gap-2">
                    <FiMail className="text-gray-400" size={16} />
                    <span>{getVendorDisplay(viewingPO).email}</span>
                  </div>
                )}
                {viewingPO.expectedDelivery && (
                  <div className="flex items-center gap-2">
                    <FiCalendar className="text-gray-400" size={16} />
                    <span>Expected: {formatDate(viewingPO.expectedDelivery)}</span>
                  </div>
                )}
                {getVendorDisplay(viewingPO).address && (
                  <div className="col-span-2 flex items-start gap-2">
                    <FiMapPin className="text-gray-400 mt-0.5" size={16} />
                    <span>{getVendorDisplay(viewingPO).address}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Items Table */}
            <div>
              <h4 className="mb-3 text-sm font-semibold text-gray-900">Items ({viewingPO.items?.length || 0})</h4>
              <div className="overflow-hidden rounded-lg border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">#</th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Item</th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Description</th>
                      <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">Qty</th>
                      <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">Unit</th>
                      <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">Unit Price</th>
                      <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {viewingPO.items?.map((item, idx) => (
                      <tr key={idx}>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">{idx + 1}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900">{item.itemName}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{item.description || "—"}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-center text-sm text-gray-700">{item.quantity}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-center text-sm text-gray-500">{UNIT_OPTIONS.find(u => u.value === item.unit)?.label || item.unit}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-sm text-gray-700">{formatCurrency(item.unitPrice)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-medium text-gray-900">{formatCurrency(item.quantity * item.unitPrice)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50">
                    <tr>
                      <td colSpan={6} className="px-4 py-3 text-right text-sm font-semibold text-gray-900">Grand Total</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-bold text-indigo-600">
                        {formatCurrency(viewingPO.items?.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0) || 0)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Notes */}
            {viewingPO.notes && (
              <div className="rounded-lg bg-gray-50 p-4">
                <h4 className="text-sm font-semibold text-gray-700 mb-2">Notes</h4>
                <p className="text-sm text-gray-600">{viewingPO.notes}</p>
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2 border-t border-gray-200">
              <button
                onClick={() => {
                  setViewModalOpen(false)
                  setViewingPO(null)
                }}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                Close
              </button>
              <button
                onClick={() => handlePrint(viewingPO)}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                <FiPrinter size={16} />
                Print
              </button>
              {canManageGRNActions && (
                <Tooltip title={!canCreateGRNForPurchaseOrder(viewingPO) ? "GRN can only be recorded while SENT, APPROVED, or PARTIALLY_RECEIVED" : undefined}>
                  <button
                    onClick={() => {
                      setViewModalOpen(false)
                      openGRNModal(viewingPO)
                    }}
                    disabled={!canCreateGRNForPurchaseOrder(viewingPO)}
                    className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <FiPackage size={16} />
                    Record GRN
                  </button>
                </Tooltip>
              )}
              <Tooltip title={editDisabledReason(viewingPO)}>
                <button
                  onClick={() => {
                    setViewModalOpen(false)
                    openEditModal(viewingPO)
                  }}
                  disabled={!!editDisabledReason(viewingPO)}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <FiEdit2 size={16} />
                  Edit PO
                </button>
              </Tooltip>
            </div>
          </div>
        )}
      </Modal>

      {/* GRN Modal */}
      <Modal
        title={
          grnFormMode === "list"
            ? "Goods Receiving Notes (GRN)"
            : existingGRN?.id
            ? "Edit GRN"
            : "New GRN"
        }
        open={grnModalOpen}
        onCancel={closeGRNModal}
        footer={null}
        width={1000}
      >
        {grnPO && (
          <div className="mt-4">
            <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
              <div>
                <span className="text-gray-500">PO Number: </span>
                <span className="font-medium">{grnPO.poNumber || `PO-${grnPO.id.slice(0, 8)}`}</span>
              </div>
              <div>
                <span className="text-gray-500">Vendor: </span>
                <span className="font-medium">{grnPO.vendorName}</span>
              </div>
            </div>

            {grnFormMode === "list" ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-gray-900">Existing GRNs ({poGRNs.length})</h4>
                  <Tooltip title={
                    !canManageGRNActions
                      ? "Only an Admin or Accountant can create a GRN"
                      : (poSummary && poSummary.every((s) => s.pendingQuantity <= 0))
                        ? "All items on this PO have already been fully received"
                        : undefined
                  }>
                    <button
                      type="button"
                      onClick={startNewGRN}
                      disabled={!canManageGRNActions || !poSummary || poSummary.every((s) => s.pendingQuantity <= 0)}
                      className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <FiPlus size={14} />
                      New GRN
                    </button>
                  </Tooltip>
                </div>

                {grnListLoading ? (
                  <Skeleton active paragraph={{ rows: 3 }} />
                ) : poGRNs.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No GRNs recorded yet for this PO" />
                ) : (
                  <div className="border border-gray-200 rounded-lg divide-y divide-gray-100">
                    {poGRNs.map((grn) => {
                      const grnBadge = GRN_STATUS_BADGE[grn.status] || GRN_STATUS_BADGE.PENDING
                      return (
                      <div key={grn.id} className="flex items-center justify-between px-4 py-3">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{grn.grnNumber || `GRN-${grn.id.slice(0, 8)}`}</p>
                          <p className="text-xs text-gray-500">
                            {formatDate(grn.receivedDate)} · Received by {grn.receivedBy || "—"}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${grnBadge.bgColor} ${grnBadge.color}`}>
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: grnBadge.dotColor }} />
                            {grnBadge.label}
                          </span>
                          {/* Contextual status actions — only the valid next-states for the current status (§3.2) */}
                          <StatusActionButtons
                            variant="link"
                            options={getTransitions(GRN_TRANSITIONS, grn.status).map((t) => ({
                              ...t,
                              disabled: !canManageGRNActions,
                              disabledReason: "Only an Admin or Accountant can change a GRN's status",
                            }))}
                            updatingStatus={grnStatusUpdatingId === grn.id ? grnStatusUpdatingTarget : undefined}
                            onTransition={(status) => handleChangeGRNStatus(grn, status)}
                          />
                          <Tooltip title={grn.status !== "PENDING" ? "Only a PENDING GRN can be edited" : undefined}>
                            <button
                              type="button"
                              onClick={() => startEditGRN(grn)}
                              disabled={!canManageGRNActions || grn.status !== "PENDING"}
                              className="text-sm font-medium text-violet-600 hover:text-violet-700 disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              Edit
                            </button>
                          </Tooltip>
                          <Tooltip title={!["PENDING", "REJECTED"].includes(grn.status) ? "Only a PENDING or REJECTED GRN can be deleted" : undefined}>
                            <Popconfirm
                              title="Delete this GRN?"
                              description="This action cannot be undone."
                              onConfirm={() => handleDeleteGRN(grn)}
                              okText="Delete"
                              okButtonProps={{ danger: true }}
                              disabled={!canManageGRNActions || !["PENDING", "REJECTED"].includes(grn.status)}
                            >
                              <button
                                type="button"
                                disabled={!canManageGRNActions || !["PENDING", "REJECTED"].includes(grn.status)}
                                className="text-sm font-medium text-red-600 hover:text-red-700 disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                Delete
                              </button>
                            </Popconfirm>
                          </Tooltip>
                        </div>
                      </div>
                      )
                    })}
                  </div>
                )}

                {poSummary && poSummary.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900 mb-2">Item Summary</h4>
                    <div className="overflow-hidden rounded-lg border border-gray-200">
                      <table className="min-w-full divide-y divide-gray-200 text-sm">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2 text-left text-xs font-medium uppercase text-gray-500">Item</th>
                            <th className="px-3 py-2 text-center text-xs font-medium uppercase text-gray-500">Ordered</th>
                            <th className="px-3 py-2 text-center text-xs font-medium uppercase text-gray-500">Received</th>
                            <th className="px-3 py-2 text-center text-xs font-medium uppercase text-gray-500">Damaged</th>
                            <th className="px-3 py-2 text-center text-xs font-medium uppercase text-gray-500">Pending</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                          {poSummary.map((s) => (
                            <tr key={s.itemId}>
                              <td className="px-3 py-2">{s.itemName}</td>
                              <td className="px-3 py-2 text-center">{s.orderedQuantity}</td>
                              <td className="px-3 py-2 text-center">{s.receivedQuantity}</td>
                              <td className="px-3 py-2 text-center">{s.damagedQuantity}</td>
                              <td className="px-3 py-2 text-center font-medium">{s.pendingQuantity}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Form form={grnForm} layout="vertical" onFinish={handleCreateOrUpdateGRN}>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <Form.Item
                    label="GRN Date"
                    name="receivedDate"
                    rules={[{ required: true, message: "Please select GRN date" }]}
                  >
                    <DatePicker
                      className="w-full"
                      disabledDate={(date) => !isReceivedDateValid(date ? date.toDate() : null)}
                    />
                  </Form.Item>
                  <Form.Item
                    label="Received By"
                    name="receivedBy"
                    rules={[{ required: true, message: "Please enter who received the goods" }]}
                  >
                    <Input placeholder="Enter receiver name" />
                  </Form.Item>
                </div>
                <Form.Item label="Remarks" name="remarks" className="mb-4">
                  <Input.TextArea rows={2} placeholder="Overall remarks for this GRN" />
                </Form.Item>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                      <FiPackage size={16} className="text-gray-400" />
                      GRN Items
                    </label>
                    <span className="text-xs text-gray-500">
                      Received quantity defaults to each item's remaining pending quantity
                    </span>
                  </div>

                  <div className="border border-gray-200 rounded-lg overflow-hidden">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                            Item
                          </th>
                          <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase w-20">
                            Ordered
                          </th>
                          <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase w-24">
                            Received
                          </th>
                          <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase w-24">
                            Damaged
                          </th>
                          <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase w-24">
                            Net Received
                          </th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-40">
                            Item Remarks
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 bg-white">
                        {grnItems.map((item, index) => {
                          const netReceived =
                            (item.receivedQuantity || 0) - (item.damagedQuantity || 0)

                          return (
                            <tr key={index}>
                              <td className="px-3 py-2 text-sm text-gray-800">
                                {item.itemName}
                              </td>
                              <td className="px-3 py-2 text-center text-sm text-gray-600">
                                {item.orderedQuantity}
                              </td>
                              <td className="px-3 py-2">
                                <InputNumber
                                  min={0}
                                  value={item.receivedQuantity}
                                  onChange={(val) =>
                                    handleGRNItemChange(index, "receivedQuantity", val || 0)
                                  }
                                  className="w-full"
                                  size="small"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <InputNumber
                                  min={0}
                                  value={item.damagedQuantity}
                                  onChange={(val) =>
                                    handleGRNItemChange(index, "damagedQuantity", val || 0)
                                  }
                                  className="w-full"
                                  size="small"
                                />
                              </td>
                              <td className="px-3 py-2 text-center text-sm font-medium text-gray-800">
                                {netReceived}
                              </td>
                              <td className="px-3 py-2">
                                <Input
                                  placeholder="Item remarks"
                                  value={item.remarks}
                                  onChange={(e) =>
                                    handleGRNItemChange(index, "remarks", e.target.value)
                                  }
                                  size="small"
                                />
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 mt-6 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => setGrnFormMode("list")}
                    className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={grnLoading}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
                  >
                    {grnLoading ? "Saving GRN..." : existingGRN?.id ? "Update GRN" : "Save GRN"}
                  </button>
                </div>
              </Form>
            )}
          </div>
        )}
      </Modal>
    </ParentLayout>
  )
}

export { PurchaseOrders }

