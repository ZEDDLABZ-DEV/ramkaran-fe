/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react"
import { Modal, Form, DatePicker, Select, InputNumber, Input, Button } from "antd"
import dayjs, { type Dayjs } from "dayjs"
import { Request } from "../../utils/Request"
import { toast } from "react-hot-toast"
import { toUtcMidnightIso } from "../../pages/books/utils"

interface AllocateFundModalProps {
  open: boolean
  projectId: string
  onCancel: () => void
  /** Called after a successful allocation, so the parent can re-fetch. */
  onSuccess: () => void
}

interface AllocateFundFormValues {
  date: Dayjs
  supervisorId: string
  amount: number
  notes?: string
}

export const AllocateFundModal = ({ open, projectId, onCancel, onSuccess }: AllocateFundModalProps) => {
  const [form] = Form.useForm<AllocateFundFormValues>()
  const [supervisors, setSupervisors] = useState<any[]>([])
  const [supervisorsLoading, setSupervisorsLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    form.setFieldsValue({ date: dayjs() })
    if (supervisors.length === 0) {
      void fetchSupervisors()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const fetchSupervisors = async () => {
    setSupervisorsLoading(true)
    try {
      const res: any = await Request.get("/v1/api/users/list/managers")
      setSupervisors(res.data || [])
    } catch (error) {
      console.log(error)
      toast.error("Failed to load supervisors")
    } finally {
      setSupervisorsLoading(false)
    }
  }

  const handleClose = () => {
    form.resetFields()
    onCancel()
  }

  const handleSubmit = async (values: AllocateFundFormValues) => {
    setSubmitting(true)
    try {
      await Request.post("/v1/api/budget/assign", {
        supervisorId: values.supervisorId,
        projectId,
        date: toUtcMidnightIso(values.date),
        amount: values.amount,
        description: values.notes?.trim() || "",
      })
      toast.success("Fund allocated successfully")
      form.resetFields()
      onSuccess()
    } catch (err: any) {
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to allocate fund")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={null}
      open={open}
      onCancel={handleClose}
      footer={null}
      width={480}
      styles={{ body: { padding: 0 } }}
    >
      <div className="border-b border-gray-100 px-6 pt-5 pb-1">
        <h2 className="m-0 text-lg font-semibold text-gray-800">Allocate Fund</h2>
        <p className="mt-1 mb-3 text-sm text-gray-400">
          Give a supervisor cash for daily site expenses
        </p>
      </div>
      <Form form={form} layout="vertical" onFinish={handleSubmit} className="px-6 py-4">
        <Form.Item
          label="Date"
          name="date"
          rules={[{ required: true, message: "Please select a date" }]}
        >
          <DatePicker
            size="large"
            className="w-full"
            format="DD MMM YYYY"
            disabledDate={(current) => current && current > dayjs().add(1, "day").endOf("day")}
          />
        </Form.Item>
        <Form.Item
          label="Supervisor"
          name="supervisorId"
          rules={[{ required: true, message: "Please select a supervisor" }]}
        >
          <Select
            size="large"
            placeholder="Select supervisor"
            loading={supervisorsLoading}
            showSearch
            optionFilterProp="label"
            options={supervisors.map((u: any) => ({ label: u.name, value: u.id }))}
          />
        </Form.Item>
        <Form.Item
          label="Amount (₹)"
          name="amount"
          rules={[
            { required: true, message: "Please enter amount" },
            { type: "number", min: 0.01, message: "Amount must be greater than 0" },
          ]}
        >
          <InputNumber
            size="large"
            className="w-full!"
            placeholder="Enter amount"
            prefix="₹"
            min={0}
            precision={2}
          />
        </Form.Item>
        <Form.Item label="Notes (optional)" name="notes">
          <Input.TextArea rows={2} placeholder="E.g. Weekly site expenses" />
        </Form.Item>
        <Form.Item className="mb-0 mt-2">
          <div className="flex justify-end gap-3">
            <Button onClick={handleClose}>Cancel</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={submitting}
              className="bg-[#1F2937]! hover:bg-[#374151]! border-none!"
            >
              Allocate Fund
            </Button>
          </div>
        </Form.Item>
      </Form>
    </Modal>
  )
}
