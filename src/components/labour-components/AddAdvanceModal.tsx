/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react"
import { Modal, Form, DatePicker, InputNumber, Input, Button, Select } from "antd"
import dayjs, { type Dayjs } from "dayjs"
import { toast } from "react-hot-toast"
import { advancesRepository } from "../../pages/labour/labourRepository"

export interface SelectOption {
  label: string
  value: string
}

interface AddAdvanceModalProps {
  open: boolean
  projectOptions: SelectOption[]
  labourOptions: SelectOption[]
  /** Pre-selects the project field (e.g. when a project filter is active). */
  defaultProjectId?: string
  /** Pre-selects the labour field (e.g. when a labour filter is active). */
  defaultLabourId?: string
  onCancel: () => void
  /** Called after a successful creation, so the parent can re-fetch. */
  onSuccess: () => void
}

interface AddAdvanceFormValues {
  projectId: string
  labourId: string
  amount: number
  date: Dayjs
  notes?: string
}

export const AddAdvanceModal = ({
  open,
  projectOptions,
  labourOptions,
  defaultProjectId,
  defaultLabourId,
  onCancel,
  onSuccess,
}: AddAdvanceModalProps) => {
  const [form] = Form.useForm<AddAdvanceFormValues>()
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        date: dayjs(),
        projectId: defaultProjectId || undefined,
        labourId: defaultLabourId || undefined,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const handleClose = () => {
    form.resetFields()
    onCancel()
  }

  const handleSubmit = async (values: AddAdvanceFormValues) => {
    setSubmitting(true)
    try {
      await advancesRepository.create({
        projectId: values.projectId,
        labourId: values.labourId,
        amount: values.amount,
        date: values.date.format("YYYY-MM-DD"),
        notes: values.notes?.trim() || undefined,
      })
      toast.success("Advance recorded successfully")
      form.resetFields()
      onSuccess()
    } catch (err: any) {
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to record advance")
    } finally {
      setSubmitting(false)
    }
  }

  const filterOption = (input: string, option?: SelectOption) =>
    (option?.label ?? "").toLowerCase().includes(input.toLowerCase())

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
        <h2 className="m-0 text-lg font-semibold text-gray-800">Give Advance</h2>
        <p className="mt-1 mb-3 text-sm text-gray-400">
          Record an advance given to a labour against a project. It is deducted in that
          project's salary calculation.
        </p>
      </div>
      <Form form={form} layout="vertical" onFinish={handleSubmit} className="px-6 py-4">
        <Form.Item
          label="Project"
          name="projectId"
          rules={[{ required: true, message: "Please select a project" }]}
        >
          <Select
            size="large"
            placeholder="Select project"
            showSearch
            filterOption={filterOption}
            options={projectOptions}
          />
        </Form.Item>
        <Form.Item
          label="Labour"
          name="labourId"
          rules={[{ required: true, message: "Please select a labour" }]}
        >
          <Select
            size="large"
            placeholder="Select labour"
            showSearch
            filterOption={filterOption}
            options={labourOptions}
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
        <Form.Item
          label="Date"
          name="date"
          rules={[{ required: true, message: "Please select a date" }]}
        >
          <DatePicker size="large" className="w-full" format="DD MMM YYYY" />
        </Form.Item>
        <Form.Item label="Notes (optional)" name="notes">
          <Input.TextArea rows={2} placeholder="E.g. Festival advance" />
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
              Give Advance
            </Button>
          </div>
        </Form.Item>
      </Form>
    </Modal>
  )
}
