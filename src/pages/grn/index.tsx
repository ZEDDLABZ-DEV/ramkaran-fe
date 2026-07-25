/* eslint-disable @typescript-eslint/no-explicit-any */
import { useContext, useEffect, useState } from "react";
import { ParentLayout } from "../../layout/ParentLayout"
import { DatePicker, Empty, Form, Input, InputNumber, Modal, Popconfirm, Segmented, Select, Skeleton, Table, Tooltip } from "antd";
import { LuClipboardList } from "react-icons/lu";
import { BiPrinter } from "react-icons/bi";
import { FiChevronDown, FiEdit2, FiEye, FiPackage, FiPlus, FiSearch, FiTrash2 } from "react-icons/fi";
import { Request } from "../../utils/Request";
import { AuthContext } from "../../context/AuthContext";
import { canManageGRN } from "../../utils/roles";
import { getApiErrorMessage } from "../../utils/apiError";
import { StatusActionButtons } from "../../components/status-actions/StatusActionButtons";
import { GRN_TRANSITIONS, getTransitions } from "../../utils/workflow";
import {
  GRN_STATUSES,
  canCreateGRNForPurchaseOrder,
  useGRN,
  validateGRNLines,
  getSubmittableGRNLines,
  isReceivedDateValid,
  type GRN,
  type GRNItem,
  type GRNStatus,
  type GRNSummaryItem,
} from "../../hooks/useGRN";
import toast from "react-hot-toast";
import moment from "moment";

// Real backend statuses only — never fabricated from item quantities
const GRN_STATUS_CONFIG: Record<GRNStatus, { label: string, color: string; bgColor: string; dotColor: string }> = {
  PENDING: { label: "Pending", color: "text-gray-700", bgColor: "bg-gray-100", dotColor: "#6b7280" },
  COMPLETED: { label: "Completed", color: "text-emerald-700", bgColor: "bg-emerald-50", dotColor: "#10b981" },
  PARTIALLY_RECEIVED: { label: "Partially Received", color: "text-amber-700", bgColor: "bg-amber-50", dotColor: "#f59e0b" },
  REJECTED: { label: "Rejected", color: "text-red-700", bgColor: "bg-red-50", dotColor: "#ef4444" },
}

const GRN_STATUS_OPTIONS = GRN_STATUSES.map((value) => ({ value, label: GRN_STATUS_CONFIG[value].label }))

const renderStatusBadge = (status: GRNStatus) => {
    const config = GRN_STATUS_CONFIG[status] || GRN_STATUS_CONFIG.PENDING
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${config.bgColor} ${config.color}`}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: config.dotColor }} />
            {config.label}
        </span>
    )
}

const GRN_PAGE = () => {
    const { user } = useContext(AuthContext) as any
    // Create/Edit/Delete/Status-change all require Admin or Accountant
    const canManage = canManageGRN(user)

    // "By Purchase Order" mirrors the original drill-in flow; "All GRNs" is the global,
    // Status+Project-filterable browsing list (mobile's GrnListScreen, §3.1.1)
    const [viewMode, setViewMode] = useState<"po" | "all">("po")

    const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
    const [selectedPurchaseOrder, setSelectedPurchaseOrder] = useState<any>(null);
    const [posLoading, setPosLoading] = useState(false);

    const [projects, setProjects] = useState<any[]>([])
    const [globalStatusFilter, setGlobalStatusFilter] = useState<GRNStatus | "">("")
    const [globalProjectFilter, setGlobalProjectFilter] = useState<string>("")

    const { grns, summary, loading: grnLoading, loadForPurchaseOrder, loadAll, clear, createGRN, updateGRN, deleteGRN, changeGRNStatus } = useGRN()
    const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null)
    const [statusUpdatingTarget, setStatusUpdatingTarget] = useState<GRNStatus | null>(null)

    const [viewModalOpen, setViewModalOpen] = useState(false)
    const [viewingGRN, setViewingGRN] = useState<GRN | null>(null)

    // Shared Create/Edit form modal
    const [formModalOpen, setFormModalOpen] = useState(false)
    const [formMode, setFormMode] = useState<"create" | "edit">("create")
    const [editingGRN, setEditingGRN] = useState<GRN | null>(null)
    const [formItems, setFormItems] = useState<GRNItem[]>([])
    const [formLoading, setFormLoading] = useState(false)
    const [form] = Form.useForm()

    // "New GRN" from the global list has no PO context yet — this picker is step 1
    // (search/pick an eligible PO) before step 2 (quantities), mirroring mobile (§3.1.2)
    const [poPickerModalOpen, setPoPickerModalOpen] = useState(false)
    const [poPickerSearch, setPoPickerSearch] = useState("")

    const getPurchaseOrders = async () => {
        setPosLoading(true);
        try {
            const response = await Request.get('/v1/api/purchase-orders');
            setPurchaseOrders(response.data || []);
        } catch (error) {
            console.log(error);
            toast.error(getApiErrorMessage(error, 'Failed to load purchase orders'))
        } finally {
            setPosLoading(false);
        }
    }

    const getProjects = async () => {
        try {
            const response = await Request.get('/v1/api/projects/all')
            setProjects(response.data || [])
        } catch (error) {
            console.log(error)
        }
    }

    // Cross-references the already-loaded (unfiltered) PO list — avoids needing the
    // backend to embed PO/project data directly onto every GRN in the global list
    const getPOInfo = (purchaseOrderId: string) => purchaseOrders.find((p) => p.id === purchaseOrderId)

    const handlePOChange = async (poId: string) => {
        const po = purchaseOrders.find((p) => p.id === poId) || null
        setSelectedPurchaseOrder(po)
        clear()
        if (po?.id) {
            try {
                const result = await loadForPurchaseOrder(po.id)
                return { po, summary: result.summary }
            } catch (error) {
                console.log(error)
                toast.error(getApiErrorMessage(error, "Failed to load GRN data for this purchase order"))
            }
        }
        return { po, summary: null as GRNSummaryItem[] | null }
    }

    const handleViewModeChange = (mode: "po" | "all") => {
        setViewMode(mode)
        clear()
        setSelectedPurchaseOrder(null)
    }

    const reloadCurrentView = async () => {
        if (viewMode === "all") {
            await loadAll({ status: globalStatusFilter || undefined, projectId: globalProjectFilter || undefined })
        } else if (selectedPurchaseOrder?.id) {
            await loadForPurchaseOrder(selectedPurchaseOrder.id)
        }
    }

    // Re-query the global list whenever its filters (or the mode) change
    useEffect(() => {
        if (viewMode !== "all") return
        loadAll({ status: globalStatusFilter || undefined, projectId: globalProjectFilter || undefined })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewMode, globalStatusFilter, globalProjectFilter])

    // Merges a GRN's raw items with the summary/PO item metadata for display (itemName/unit).
    // Accepts explicit overrides so callers can use freshly-fetched data instead of the
    // (possibly stale, not-yet-re-rendered) hook state right after an async load.
    const getDisplayItems = (grn: GRN, summaryOverride?: GRNSummaryItem[] | null, poOverride?: any) => {
        const summaryToUse = summaryOverride !== undefined ? summaryOverride : summary
        const poToUse = poOverride !== undefined
            ? poOverride
            : (selectedPurchaseOrder?.id === grn.purchaseOrderId ? selectedPurchaseOrder : getPOInfo(grn.purchaseOrderId))
        return (grn.items || []).map((it) => {
            const summaryItem = summaryToUse?.find((s) => s.itemId === it.purchaseOrderItemId)
            const poItem = poToUse?.items?.find((pi: any) => pi.id === it.purchaseOrderItemId)
            return {
                ...it,
                itemName: summaryItem?.itemName || poItem?.itemName || it.itemName || "—",
                unit: summaryItem?.unit || poItem?.unit || it.unit || "—",
                orderedQuantity: it.orderedQuantity ?? summaryItem?.orderedQuantity ?? poItem?.quantity ?? 0,
            }
        })
    }

    const handlePrintGRN = (grn: GRN) => {
        const items = getDisplayItems(grn)
        const poInfo = getPOInfo(grn.purchaseOrderId) || selectedPurchaseOrder
        const poNumber = poInfo?.poNumber || `PO-${grn.purchaseOrderId.slice(0, 8)}`
        const vendorName = poInfo?.vendorName || "—"
        const grnNumber = grn.grnNumber || `GRN-${grn.id.slice(0, 8)}`

        const printWindow = window.open("", "_blank")
        if (!printWindow) return

        printWindow.document.write(`
      <html>
        <head>
          <title>GRN - ${grnNumber}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 40px; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; border-bottom: 2px solid #333; padding-bottom: 16px; }
            h1 { margin: 0 0 6px 0; font-size: 24px; }
            .meta { color: #555; font-size: 13px; line-height: 1.8; }
            .info-section { margin: 20px 0; padding: 12px; background-color: #f9f9f9; border-radius: 6px; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            th, td { border: 1px solid #ddd; padding: 10px; text-align: left; font-size: 13px; }
            th { background-color: #f5f5f5; font-weight: 600; }
            .right { text-align: right; }
            .center { text-align: center; }
            @media print { body { padding: 20px; } }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1>GOODS RECEIVING NOTE (GRN)</h1>
              <div class="meta">
                <div><strong>GRN Number:</strong> ${grnNumber}</div>
                <div><strong>PO Number:</strong> ${poNumber}</div>
                <div><strong>Status:</strong> ${grn.status}</div>
              </div>
            </div>
            <div style="text-align: right;">
              <div class="meta">
                <div><strong>Received Date:</strong> ${moment(grn.receivedDate).format('MMM DD, YYYY')}</div>
                <div><strong>Received By:</strong> ${grn.receivedBy || "—"}</div>
              </div>
            </div>
          </div>

          <div class="info-section">
            <div class="meta">
              <div><strong>Vendor:</strong> ${vendorName}</div>
              ${grn.remarks ? `<div style="margin-top: 8px;"><strong>Remarks:</strong> ${grn.remarks}</div>` : ''}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 34px;">#</th>
                <th>Item</th>
                <th class="center" style="width: 80px;">Unit</th>
                <th class="center" style="width: 90px;">Ordered</th>
                <th class="center" style="width: 90px;">Received</th>
                <th class="center" style="width: 90px;">Damaged</th>
                <th class="center" style="width: 90px;">Net</th>
                <th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              ${items.map((it: any, idx: number) => {
            const net = (it.receivedQuantity || 0) - (it.damagedQuantity || 0)
            return `
                  <tr>
                    <td class="center">${idx + 1}</td>
                    <td>${it.itemName}</td>
                    <td class="center">${it.unit}</td>
                    <td class="center">${it.orderedQuantity}</td>
                    <td class="center">${it.receivedQuantity ?? 0}</td>
                    <td class="center">${it.damagedQuantity ?? 0}</td>
                    <td class="center"><strong>${net}</strong></td>
                    <td>${it.remarks || "—"}</td>
                  </tr>
                `
        }).join("")}
            </tbody>
          </table>

          <div style="margin-top: 40px; font-size: 12px; color: #666;">
            <p>Generated on: ${new Date().toLocaleString()}</p>
          </div>
        </body>
      </html>
    `)

        printWindow.document.close()
        printWindow.print()
    }

    const handleViewGRN = (grn: GRN) => {
        setViewingGRN(grn)
        setViewModalOpen(true)
    }

    const openCreateModal = (poOverride?: any, summaryOverride?: GRNSummaryItem[] | null) => {
        const po = poOverride !== undefined ? poOverride : selectedPurchaseOrder
        const summaryToUse = summaryOverride !== undefined ? summaryOverride : summary

        if (!canManage) {
            toast.error("Only an Admin or Accountant can create a GRN")
            return
        }
        if (!po || !canCreateGRNForPurchaseOrder(po)) {
            toast.error("GRN can only be created when the PO status is SENT, APPROVED, or PARTIALLY_RECEIVED")
            return
        }
        if (!summaryToUse) return

        setSelectedPurchaseOrder(po)
        setFormMode("create")
        setEditingGRN(null)
        setFormItems(summaryToUse.map((s) => ({
            purchaseOrderItemId: s.itemId,
            itemName: s.itemName,
            unit: s.unit,
            orderedQuantity: s.orderedQuantity,
            receivedQuantity: s.pendingQuantity,
            damagedQuantity: 0,
            remarks: "",
        })))
        form.resetFields()
        form.setFieldsValue({ receivedDate: moment(), receivedBy: "", remarks: "" })
        setFormModalOpen(true)
    }

    // Entry point for the "New GRN" button — reuses the direct flow when a PO is already
    // in context, otherwise opens the PO picker first (global list has no PO context yet)
    const openNewGRNFlow = () => {
        if (!canManage) {
            toast.error("Only an Admin or Accountant can create a GRN")
            return
        }
        if (viewMode === "all" || !selectedPurchaseOrder) {
            setPoPickerSearch("")
            setPoPickerModalOpen(true)
            return
        }
        openCreateModal()
    }

    const handlePickPOForNewGRN = async (po: any) => {
        setPoPickerModalOpen(false)
        const result = await handlePOChange(po.id)
        openCreateModal(result.po, result.summary)
    }

    const openEditModal = async (grn: GRN) => {
        if (!canManage) {
            toast.error("Only an Admin or Accountant can edit a GRN")
            return
        }
        if (grn.status !== "PENDING") {
            toast.error("Only a PENDING GRN can be edited")
            return
        }

        // Editing a GRN from the global list (or a different PO) needs that PO's item
        // summary loaded first — use the directly-returned result, not the (stale) hook state
        let summaryForPO = summary
        let poForGrn = selectedPurchaseOrder
        if (selectedPurchaseOrder?.id !== grn.purchaseOrderId) {
            poForGrn = purchaseOrders.find((p) => p.id === grn.purchaseOrderId) || null
            setSelectedPurchaseOrder(poForGrn)
            const result = await loadForPurchaseOrder(grn.purchaseOrderId)
            summaryForPO = result.summary
        }

        setFormMode("edit")
        setEditingGRN(grn)
        setFormItems(getDisplayItems(grn, summaryForPO, poForGrn).map((it) => ({
            purchaseOrderItemId: it.purchaseOrderItemId,
            itemName: it.itemName,
            unit: it.unit,
            orderedQuantity: it.orderedQuantity,
            receivedQuantity: it.receivedQuantity || 0,
            damagedQuantity: it.damagedQuantity || 0,
            remarks: it.remarks || "",
        })))
        form.resetFields()
        form.setFieldsValue({
            receivedDate: grn.receivedDate ? moment(grn.receivedDate) : moment(),
            receivedBy: grn.receivedBy,
            remarks: grn.remarks || "",
        })
        setFormModalOpen(true)
    }

    const closeFormModal = () => {
        setFormModalOpen(false)
        setEditingGRN(null)
        setFormItems([])
        form.resetFields()
    }

    const handleFormItemChange = (index: number, field: keyof GRNItem, value: any) => {
        const newItems = [...formItems]
        newItems[index] = { ...newItems[index], [field]: value }
        setFormItems(newItems)
    }

    const handleSubmitGRNForm = async (values: any) => {
        if (!canManage) {
            toast.error("Only an Admin or Accountant can manage GRNs")
            return
        }
        if (formMode === "create" && !selectedPurchaseOrder) return
        if (formMode === "edit" && !editingGRN) return

        if (!isReceivedDateValid(values.receivedDate ? values.receivedDate.toDate() : null)) {
            toast.error("Received Date must not be more than 1 day in the future or older than 365 days")
            return
        }

        // Rows left at 0/0 received & damaged are dropped before validating and submitting (§3.1.2)
        const submittableItems = getSubmittableGRNLines(formItems)

        // An edit's own prior contribution is already netted out of the summary's
        // pendingQuantity, so add it back before validating against the max
        const extraAllowance = new Map<string, number>()
        if (formMode === "edit" && editingGRN) {
            editingGRN.items.forEach((it) => {
                extraAllowance.set(it.purchaseOrderItemId, it.receivedQuantity || 0)
            })
        }
        const validationError = validateGRNLines(submittableItems, summary, extraAllowance)
        if (validationError) {
            toast.error(validationError)
            return
        }

        const payload = {
            purchaseOrderId: formMode === "edit" ? editingGRN!.purchaseOrderId : selectedPurchaseOrder!.id,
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

        try {
            setFormLoading(true)
            if (formMode === "edit" && editingGRN) {
                await updateGRN(editingGRN.id, payload)
                toast.success("GRN updated successfully")
            } else {
                await createGRN(payload)
                toast.success("GRN created successfully")
            }

            await reloadCurrentView()
            closeFormModal()
        } catch (error) {
            console.log(error)
            toast.error(getApiErrorMessage(error, formMode === "edit" ? "Failed to update GRN" : "Failed to create GRN"))
        } finally {
            setFormLoading(false)
        }
    }

    const handleDeleteGRN = async (grn: GRN) => {
        if (!canManage) {
            toast.error("Only an Admin or Accountant can delete a GRN")
            return
        }
        try {
            await deleteGRN(grn.id)
            toast.success("GRN deleted")
            await reloadCurrentView()
        } catch (error) {
            console.log(error)
            toast.error(getApiErrorMessage(error, "Failed to delete GRN"))
        }
    }

    const handleChangeStatus = async (grn: GRN, status: GRNStatus) => {
        if (!canManage) {
            toast.error("Only an Admin or Accountant can change a GRN's status")
            return
        }
        try {
            setStatusUpdatingId(grn.id)
            setStatusUpdatingTarget(status)
            await changeGRNStatus(grn.id, status)
            toast.success("GRN status updated")
            await reloadCurrentView()
            setViewingGRN((prev) => (prev?.id === grn.id ? { ...prev, status } : prev))
        } catch (error) {
            console.log(error)
            toast.error(getApiErrorMessage(error, "Failed to update GRN status"))
        } finally {
            setStatusUpdatingId(null)
            setStatusUpdatingTarget(null)
        }
    }

    useEffect(() => {
        getPurchaseOrders();
        getProjects();
    }, []);

    const canCreateNewGRN =
        canManage &&
        (viewMode === "all" || (
            !!selectedPurchaseOrder &&
            canCreateGRNForPurchaseOrder(selectedPurchaseOrder) &&
            !!summary &&
            summary.some((s) => s.pendingQuantity > 0)
        ))

    const newGRNDisabledReason = (): string | undefined => {
        if (!canManage) return "Only an Admin or Accountant can create a GRN"
        if (viewMode === "all") return undefined
        if (!selectedPurchaseOrder) return undefined
        if (!canCreateGRNForPurchaseOrder(selectedPurchaseOrder)) return "GRN can only be created while the PO is SENT, APPROVED, or PARTIALLY_RECEIVED"
        if (summary && !summary.some((s) => s.pendingQuantity > 0)) return "All items on this PO have already been fully received"
        return undefined
    }

    const renderGRNActions = (grn: GRN) => (
        <div className="flex items-center gap-3">
            <button onClick={() => handleViewGRN(grn)} className="text-gray-500 hover:text-gray-700" title="View">
                <FiEye size={16} />
            </button>
            <Tooltip title={grn.status !== "PENDING" ? "Only a PENDING GRN can be edited" : undefined}>
                <button
                    onClick={() => openEditModal(grn)}
                    disabled={!canManage || grn.status !== "PENDING"}
                    className="text-gray-500 hover:text-gray-700 disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Edit"
                >
                    <FiEdit2 size={16} />
                </button>
            </Tooltip>
            <button onClick={() => handlePrintGRN(grn)} className="text-gray-500 hover:text-gray-700" title="Print">
                <BiPrinter size={16} />
            </button>
            <Tooltip title={!["PENDING", "REJECTED"].includes(grn.status) ? "Only a PENDING or REJECTED GRN can be deleted" : undefined}>
                <Popconfirm
                    title="Delete this GRN?"
                    description="This action cannot be undone."
                    onConfirm={() => handleDeleteGRN(grn)}
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                    disabled={!canManage || !["PENDING", "REJECTED"].includes(grn.status)}
                >
                    <button
                        disabled={!canManage || !["PENDING", "REJECTED"].includes(grn.status)}
                        className="text-red-500 hover:text-red-700 disabled:opacity-30 disabled:cursor-not-allowed"
                        title="Delete"
                    >
                        <FiTrash2 size={16} />
                    </button>
                </Popconfirm>
            </Tooltip>
        </div>
    )

    const grnColumns = [
        {
            title: 'GRN Number',
            key: 'grnNumber',
            render: (grn: GRN) => grn.grnNumber || `GRN-${grn.id.slice(0, 8)}`,
        },
        {
            title: 'Received Date',
            key: 'receivedDate',
            render: (grn: GRN) => moment(grn.receivedDate).format('MMM DD, YYYY'),
        },
        {
            title: 'Received By',
            dataIndex: 'receivedBy',
            key: 'receivedBy',
            render: (val: string) => val || "—",
        },
        {
            title: 'Status',
            key: 'status',
            render: (grn: GRN) => renderStatusBadge(grn.status),
        },
        {
            title: 'Actions',
            key: 'actions',
            render: renderGRNActions,
        },
    ]

    const globalGrnColumns = [
        {
            title: 'GRN Number',
            key: 'grnNumber',
            render: (grn: GRN) => grn.grnNumber || `GRN-${grn.id.slice(0, 8)}`,
        },
        {
            title: 'Project',
            key: 'project',
            render: (grn: GRN) => getPOInfo(grn.purchaseOrderId)?.materialRequest?.project?.name || "—",
        },
        {
            title: 'PO Number',
            key: 'po',
            render: (grn: GRN) => getPOInfo(grn.purchaseOrderId)?.poNumber || `PO-${grn.purchaseOrderId.slice(0, 8)}`,
        },
        {
            title: 'Status',
            key: 'status',
            render: (grn: GRN) => renderStatusBadge(grn.status),
        },
        {
            title: 'Received By',
            dataIndex: 'receivedBy',
            key: 'receivedBy',
            render: (val: string) => val || "—",
        },
        {
            title: 'Received Date',
            key: 'receivedDate',
            render: (grn: GRN) => moment(grn.receivedDate).format('MMM DD, YYYY'),
        },
        {
            title: 'Actions',
            key: 'actions',
            render: renderGRNActions,
        },
    ]

    // Eligible POs for the "New GRN" picker (step 1) — same eligibility rule as everywhere else
    const eligiblePOs = purchaseOrders.filter(
        (po) =>
            canCreateGRNForPurchaseOrder(po) &&
            (!poPickerSearch ||
                po.poNumber?.toLowerCase().includes(poPickerSearch.toLowerCase()) ||
                po.vendorName?.toLowerCase().includes(poPickerSearch.toLowerCase()) ||
                po.materialRequest?.project?.name?.toLowerCase().includes(poPickerSearch.toLowerCase()))
    )

    return (
        <ParentLayout title="GRN">
            <div className="flex flex-col gap-6">
                {/* page header */}
                <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50">
                                <LuClipboardList className="text-indigo-600" size={24} />
                            </div>
                            <div>
                                <h1 className="text-xl font-semibold text-gray-900">Goods Receiving Notes</h1>
                                <p className="text-sm text-gray-500">
                                    {viewMode === "po" ? "Select a purchase order to view GRN details" : "Browse all GRNs across projects"}
                                </p>
                            </div>
                        </div>

                        {/* Mode toggle + PO Selector / Global filters */}
                        <div className="flex flex-wrap items-center gap-3">
                            <Segmented
                                value={viewMode}
                                onChange={(value) => handleViewModeChange(value as "po" | "all")}
                                options={[
                                    { label: "By Purchase Order", value: "po" },
                                    { label: "All GRNs", value: "all" },
                                ]}
                            />

                            {viewMode === "po" ? (
                                <Select
                                    placeholder="Select a purchase order..."
                                    value={selectedPurchaseOrder?.id}
                                    onChange={handlePOChange}
                                    loading={posLoading}
                                    className="w-64"
                                    size="large"
                                    showSearch
                                    filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
                                    options={purchaseOrders.map((purchaseOrder) => ({
                                        label: purchaseOrder.poNumber || `PO-${purchaseOrder.id.slice(0, 8)}`,
                                        value: purchaseOrder.id,
                                    }))}
                                    suffixIcon={<FiChevronDown className="text-gray-400" />}
                                />
                            ) : (
                                <>
                                    <Select
                                        placeholder="All statuses"
                                        allowClear
                                        value={globalStatusFilter || undefined}
                                        onChange={(value) => setGlobalStatusFilter(value || "")}
                                        className="w-44"
                                        size="large"
                                        options={GRN_STATUS_OPTIONS}
                                    />
                                    <Select
                                        placeholder="All projects"
                                        allowClear
                                        value={globalProjectFilter || undefined}
                                        onChange={(value) => setGlobalProjectFilter(value || "")}
                                        className="w-56"
                                        size="large"
                                        showSearch
                                        filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
                                        options={projects.map((p) => ({ label: p.name, value: p.id }))}
                                    />
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* content area */}
                {viewMode === "po" ? (
                    !selectedPurchaseOrder?.id ? (
                        <div className="rounded-xl border border-gray-200 bg-white py-20 shadow-sm">
                            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={
                                <div className="text-center">
                                    <p className="text-gray-500">Select a purchase order to view GRN</p>
                                    <p className="text-sm text-gray-400 mt-1">Choose a purchase order from the dropdown above</p>
                                </div>
                            } />
                        </div>
                    ) : grnLoading ? (
                        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                            <Skeleton active paragraph={{ rows: 5 }} />
                        </div>
                    ) : (
                        <>
                            {/* Item Summary — sourced from GET /grn/summary/purchase-order/:id, never manually computed */}
                            {summary && summary.length > 0 && (
                                <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                                    <div className="p-4 border-b border-gray-200">
                                        <h4 className="text-sm font-semibold text-gray-900">Item Summary</h4>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            PO: {selectedPurchaseOrder.poNumber || `PO-${selectedPurchaseOrder.id.slice(0, 8)}`} · Vendor: {selectedPurchaseOrder.vendorName || "—"}
                                        </p>
                                    </div>
                                    <Table
                                        dataSource={summary}
                                        rowKey="itemId"
                                        pagination={false}
                                        columns={[
                                            { title: 'Item', dataIndex: 'itemName', key: 'itemName' },
                                            { title: 'Unit', dataIndex: 'unit', key: 'unit', width: 90, align: 'center' as const },
                                            { title: 'Ordered', dataIndex: 'orderedQuantity', key: 'orderedQuantity', width: 100, align: 'center' as const },
                                            { title: 'Received', dataIndex: 'receivedQuantity', key: 'receivedQuantity', width: 100, align: 'center' as const },
                                            { title: 'Damaged', dataIndex: 'damagedQuantity', key: 'damagedQuantity', width: 100, align: 'center' as const },
                                            {
                                                title: 'Pending', dataIndex: 'pendingQuantity', key: 'pendingQuantity', width: 100, align: 'center' as const,
                                                render: (val: number) => <span className="font-semibold">{val}</span>,
                                            },
                                        ]}
                                    />
                                </div>
                            )}

                            {/* GRNs for this PO — a PO can have multiple partial GRNs, each with its own real status */}
                            <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                                <div className="flex items-center justify-between p-4 border-b border-gray-200">
                                    <h4 className="text-sm font-semibold text-gray-900">GRNs ({grns.length})</h4>
                                    <Tooltip title={newGRNDisabledReason()}>
                                        <button
                                            onClick={openNewGRNFlow}
                                            disabled={!canCreateNewGRN}
                                            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                                        >
                                            <FiPlus size={14} />
                                            New GRN
                                        </button>
                                    </Tooltip>
                                </div>
                                {grns.length === 0 ? (
                                    <div className="py-12">
                                        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No GRNs recorded yet for this PO" />
                                    </div>
                                ) : (
                                    <Table
                                        dataSource={grns}
                                        rowKey="id"
                                        pagination={false}
                                        columns={grnColumns as any}
                                    />
                                )}
                            </div>
                        </>
                    )
                ) : grnLoading ? (
                    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                        <Skeleton active paragraph={{ rows: 5 }} />
                    </div>
                ) : (
                    <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                        <div className="flex items-center justify-between p-4 border-b border-gray-200">
                            <h4 className="text-sm font-semibold text-gray-900">GRNs ({grns.length})</h4>
                            <Tooltip title={newGRNDisabledReason()}>
                                <button
                                    onClick={openNewGRNFlow}
                                    disabled={!canCreateNewGRN}
                                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    <FiPlus size={14} />
                                    New GRN
                                </button>
                            </Tooltip>
                        </div>
                        {grns.length === 0 ? (
                            <div className="py-12">
                                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No GRNs match your filters" />
                            </div>
                        ) : (
                            <Table
                                dataSource={grns}
                                rowKey="id"
                                pagination={{ pageSize: 20 }}
                                columns={globalGrnColumns as any}
                            />
                        )}
                    </div>
                )}
            </div>

            {/* Pick a Purchase Order Modal — step 1 of "New GRN" from the global list */}
            <Modal
                title="Select a Purchase Order"
                open={poPickerModalOpen}
                onCancel={() => setPoPickerModalOpen(false)}
                footer={null}
                width={600}
            >
                <div className="mt-4">
                    <Input
                        placeholder="Search by PO number, vendor, or project..."
                        prefix={<FiSearch className="text-gray-400" />}
                        value={poPickerSearch}
                        onChange={(e) => setPoPickerSearch(e.target.value)}
                        className="mb-3"
                    />
                    <div className="max-h-96 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-lg">
                        {eligiblePOs.length === 0 ? (
                            <div className="py-10">
                                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No eligible purchase orders found" />
                            </div>
                        ) : (
                            eligiblePOs.map((po) => (
                                <button
                                    key={po.id}
                                    onClick={() => handlePickPOForNewGRN(po)}
                                    className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-gray-50"
                                >
                                    <div>
                                        <p className="text-sm font-medium text-gray-900">{po.poNumber || `PO-${po.id.slice(0, 8)}`}</p>
                                        <p className="text-xs text-gray-500">
                                            {po.vendorName || "—"} {po.materialRequest?.project?.name ? `· ${po.materialRequest.project.name}` : ""}
                                        </p>
                                    </div>
                                    <span className="text-xs font-medium text-gray-400">{po.status}</span>
                                </button>
                            ))
                        )}
                    </div>
                </div>
            </Modal>

            {/* View GRN Modal */}
            <Modal
                title="GRN Details"
                open={viewModalOpen}
                onCancel={() => {
                    setViewModalOpen(false)
                    setViewingGRN(null)
                }}
                footer={null}
                width={800}
            >
                {viewingGRN && (
                    <div className="mt-4 space-y-6">
                        <div className="rounded-lg bg-gray-50 p-4">
                            <div className="flex items-start justify-between mb-4">
                                <div className="grid grid-cols-2 gap-4 flex-1">
                                    <div>
                                        <div className="text-sm text-gray-600">GRN Number</div>
                                        <div className="text-lg font-semibold text-gray-900">
                                            {viewingGRN.grnNumber || `GRN-${viewingGRN.id.slice(0, 8)}`}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-sm text-gray-600">PO Number</div>
                                        <div className="text-lg font-semibold text-gray-900">
                                            {getPOInfo(viewingGRN.purchaseOrderId)?.poNumber || `PO-${viewingGRN.purchaseOrderId.slice(0, 8)}`}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-sm text-gray-600">Received By</div>
                                        <div className="text-base font-medium text-gray-900">{viewingGRN.receivedBy}</div>
                                    </div>
                                    <div>
                                        <div className="text-sm text-gray-600">Received Date</div>
                                        <div className="text-base font-medium text-gray-900">
                                            {moment(viewingGRN.receivedDate).format('MMM DD, YYYY')}
                                        </div>
                                    </div>
                                </div>
                                {renderStatusBadge(viewingGRN.status)}
                            </div>
                            {viewingGRN.remarks && (
                                <div className="mt-4 pt-4 border-t border-gray-200">
                                    <div className="text-sm text-gray-600">Remarks</div>
                                    <div className="text-base text-gray-900 mt-1">{viewingGRN.remarks}</div>
                                </div>
                            )}

                            {/* Contextual status actions — mirrors mobile's GrnDetailScreen (§3.2) */}
                            <div className="mt-4 pt-4 border-t border-gray-200">
                                <StatusActionButtons
                                    options={getTransitions(GRN_TRANSITIONS, viewingGRN.status).map((t) => ({
                                        ...t,
                                        disabled: !canManage,
                                        disabledReason: "Only an Admin or Accountant can change a GRN's status",
                                    }))}
                                    updatingStatus={statusUpdatingId === viewingGRN.id ? statusUpdatingTarget : undefined}
                                    onTransition={(status) => handleChangeStatus(viewingGRN, status as GRNStatus)}
                                    emptyText="No further status actions available"
                                />
                            </div>
                        </div>

                        <div>
                            <h4 className="text-sm font-semibold text-gray-900 mb-3">Items</h4>
                            <div className="overflow-hidden rounded-lg border border-gray-200">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">#</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Item</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">Unit</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">Ordered</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">Received</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">Damaged</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">Net</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200 bg-white">
                                        {getDisplayItems(viewingGRN).map((item, idx) => {
                                            const net = (item.receivedQuantity || 0) - (item.damagedQuantity || 0)
                                            return (
                                                <tr key={idx}>
                                                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">{idx + 1}</td>
                                                    <td className="px-4 py-3 text-sm font-medium text-gray-900">
                                                        {item.itemName}
                                                        {item.remarks && (
                                                            <div className="text-xs text-gray-500 mt-1">{item.remarks}</div>
                                                        )}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-center text-sm text-gray-600">
                                                        {item.unit}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-center text-sm text-gray-700">
                                                        {item.orderedQuantity}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-center text-sm text-gray-700">
                                                        {item.receivedQuantity ?? 0}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-center text-sm text-gray-700">
                                                        {item.damagedQuantity ?? 0}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-center text-sm font-semibold text-gray-900">
                                                        {net}
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-4 border-t border-gray-200">
                            <button
                                onClick={() => {
                                    setViewModalOpen(false)
                                    setViewingGRN(null)
                                }}
                                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                            >
                                Close
                            </button>
                            <button
                                onClick={() => handlePrintGRN(viewingGRN)}
                                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                            >
                                <BiPrinter />
                                Print GRN
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Create / Edit GRN Modal */}
            <Modal
                title={formMode === "edit" ? "Edit GRN" : "New GRN"}
                open={formModalOpen}
                onCancel={closeFormModal}
                footer={null}
                width={1000}
            >
                <Form form={form} layout="vertical" onFinish={handleSubmitGRNForm} className="mt-4">
                    <div className="grid grid-cols-2 gap-4 mb-4">
                        <Form.Item label="PO Number">
                            <Input
                                value={
                                    selectedPurchaseOrder?.poNumber ||
                                    `PO-${((formMode === "edit" ? editingGRN?.purchaseOrderId : selectedPurchaseOrder?.id) || "").slice(0, 8)}`
                                }
                                disabled
                            />
                        </Form.Item>
                        <Form.Item label="Vendor">
                            <Input value={selectedPurchaseOrder?.vendorName || "—"} disabled />
                        </Form.Item>
                        <Form.Item
                            label="Received Date"
                            name="receivedDate"
                            rules={[{ required: true, message: "Please select received date" }]}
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
                                Rows left at 0 received / 0 damaged are ignored on save
                            </span>
                        </div>

                        <div className="border border-gray-200 rounded-lg overflow-hidden">
                            <table className="w-full">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
                                        <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase w-20">Ordered</th>
                                        <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase w-24">Received</th>
                                        <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase w-24">Damaged</th>
                                        <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase w-24">Net Received</th>
                                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase w-40">Item Remarks</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 bg-white">
                                    {formItems.map((item, index) => {
                                        const netReceived = (item.receivedQuantity || 0) - (item.damagedQuantity || 0)
                                        return (
                                            <tr key={index}>
                                                <td className="px-3 py-2 text-sm text-gray-800">
                                                    {item.itemName}
                                                    <div className="text-xs text-gray-500">{item.unit}</div>
                                                </td>
                                                <td className="px-3 py-2 text-center text-sm text-gray-600">
                                                    {item.orderedQuantity}
                                                </td>
                                                <td className="px-3 py-2">
                                                    <InputNumber
                                                        min={0}
                                                        value={item.receivedQuantity}
                                                        onChange={(val) => handleFormItemChange(index, "receivedQuantity", val || 0)}
                                                        className="w-full"
                                                        size="small"
                                                    />
                                                </td>
                                                <td className="px-3 py-2">
                                                    <InputNumber
                                                        min={0}
                                                        value={item.damagedQuantity}
                                                        onChange={(val) => handleFormItemChange(index, "damagedQuantity", val || 0)}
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
                                                        onChange={(e) => handleFormItemChange(index, "remarks", e.target.value)}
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
                            onClick={closeFormModal}
                            className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={formLoading}
                            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
                        >
                            {formLoading ? "Saving..." : formMode === "edit" ? "Update GRN" : "Save GRN"}
                        </button>
                    </div>
                </Form>
            </Modal>
        </ParentLayout>
    )
}


export { GRN_PAGE as GRN }
