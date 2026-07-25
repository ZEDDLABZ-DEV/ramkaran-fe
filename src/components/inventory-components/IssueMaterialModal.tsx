/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react"
import { Form, Input, InputNumber, Modal, Select } from "antd"
import { toast } from "react-hot-toast"
import { FiInfo } from "react-icons/fi"
import { getApiErrorMessage } from "../../utils/apiError"
import { useInventory, type InventoryItem } from "../../hooks/useInventory"
import type { ProjectOption } from "./ProjectStockTab"

interface IssueMaterialFormValues {
  projectId: string
  inventoryItemId: string
  quantity: number
  notes?: string
}

interface IssueMaterialModalProps {
  open: boolean
  onClose: () => void
  /** Called after a successful issue so the parent can refresh stock/ledger views. */
  onSuccess: () => void
  projects: ProjectOption[]
  items: InventoryItem[]
}

/**
 * "Issue Material" — the only mutation Inventory exposes (records an OUT
 * movement, decrementing project stock server-side). Role-gated to
 * admin/super_admin/supervisor by the caller (canIssueInventory) — accountant
 * can view stock but never sees this modal.
 */
export const IssueMaterialModal = ({ open, onClose, onSuccess, projects, items }: IssueMaterialModalProps) => {
  const [form] = Form.useForm<IssueMaterialFormValues>()
  const projectId = Form.useWatch("projectId", form)
  const inventoryItemId = Form.useWatch("inventoryItemId", form)

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const { projectStock, projectStockLoading, loadProjectStock, clearProjectStock, issueMaterial } = useInventory()

  // Once both Project and Material are picked, live-fetch that project's stock
  // purely to show an informational banner — the server remains the source of
  // truth and may still reject the submit with e.g. "Insufficient stock".
  useEffect(() => {
    if (!open) return
    if (projectId && inventoryItemId) {
      loadProjectStock(projectId).catch(() => clearProjectStock())
    } else {
      clearProjectStock()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, projectId, inventoryItemId])

  useEffect(() => {
    if (!open) {
      form.resetFields()
      setSubmitError(null)
      clearProjectStock()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const selectedItem = items.find((i) => i.id === inventoryItemId)
  const availableRow = projectStock?.stock?.find((s) => s.inventoryItemId === inventoryItemId)

  const handleSubmit = async (values: IssueMaterialFormValues) => {
    setSubmitError(null)
    setSubmitting(true)
    try {
      await issueMaterial({
        projectId: values.projectId,
        inventoryItemId: values.inventoryItemId,
        quantity: values.quantity,
        notes: values.notes?.trim() || undefined,
      })
      toast.success("Material issued successfully")
      onSuccess()
    } catch (error: any) {
      // Show the server's exact message (e.g. "Insufficient stock") rather than
      // inventing client-side copy — the server is the real source of truth.
      setSubmitError(getApiErrorMessage(error, "Failed to issue material"))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Issue Material" open={open} onCancel={onClose} footer={null} destroyOnClose>
      <Form form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item label="Project" name="projectId" rules={[{ required: true, message: "Please select a project" }]}>
          <Select
            placeholder="Select a project..."
            showSearch
            filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
            options={projects.map((p) => ({ label: p.name, value: p.id }))}
          />
        </Form.Item>

        <Form.Item
          label="Material"
          name="inventoryItemId"
          rules={[{ required: true, message: "Please select a material" }]}
        >
          <Select
            placeholder="Select a material..."
            showSearch
            filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
            options={items.map((i) => ({ label: `${i.name} (${i.unit})`, value: i.id }))}
          />
        </Form.Item>

        {projectId && inventoryItemId && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-700">
            <FiInfo size={16} className="shrink-0" />
            {projectStockLoading
              ? "Checking available stock..."
              : `Available stock: ${availableRow?.currentStock ?? 0} ${selectedItem?.unit || ""}`}
          </div>
        )}

        <Form.Item
          label="Quantity"
          name="quantity"
          rules={[
            { required: true, message: "Please enter a quantity" },
            {
              validator: (_, value) =>
                typeof value === "number" && value > 0
                  ? Promise.resolve()
                  : Promise.reject(new Error("Quantity must be greater than 0")),
            },
          ]}
        >
          <InputNumber className="w-full" min={0.01} step={0.01} placeholder="0.00" />
        </Form.Item>

        <Form.Item label="Notes" name="notes">
          <Input.TextArea rows={3} placeholder="Optional notes..." />
        </Form.Item>

        {submitError && (
          <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </div>
        )}

        <Form.Item className="mb-0 mt-2">
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submitting ? "Issuing..." : "Issue Material"}
            </button>
          </div>
        </Form.Item>
      </Form>
    </Modal>
  )
}
