/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react"
import { Modal, Form, DatePicker, InputNumber, Input, Button } from "antd"
import dayjs, { type Dayjs } from "dayjs"
import { toast } from "react-hot-toast"
import { expensesRepository } from "../../pages/books/expensesRepository"
import { toUtcMidnightIso } from "../../pages/books/utils"

interface AddExpenseModalProps {
  open: boolean
  projectId: string
  onCancel: () => void
  /** Called after a successful creation, so the parent can re-fetch. */
  onSuccess: () => void
}

interface AddExpenseFormValues {
  date: Dayjs
  amount: number
  notes: string
}

export const AddExpenseModal = ({ open, projectId, onCancel, onSuccess }: AddExpenseModalProps) => {
  const [form] = Form.useForm<AddExpenseFormValues>()
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      form.setFieldsValue({ date: dayjs() })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const handleClose = () => {
    form.resetFields()
    onCancel()
  }

  const handleSubmit = async (values: AddExpenseFormValues) => {
    setSubmitting(true)
    try {
      await expensesRepository.create({
        projectId,
        date: toUtcMidnightIso(values.date),
        amount: values.amount,
        notes: values.notes.trim(),
      })
      toast.success("Expense recorded successfully")
      form.resetFields()
      onSuccess()
    } catch (err: any) {
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to record expense")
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
        <h2 className="m-0 text-lg font-semibold text-gray-800">Add Expense</h2>
        <p className="mt-1 mb-3 text-sm text-gray-400">
          Record a direct project expense paid from company funds
        </p>
      </div>
      <Form form={form} layout="vertical" onFinish={handleSubmit} className="px-6 py-4">
        <Form.Item
          label="Date"
          name="date"
          rules={[{ required: true, message: "Please select a date" }]}
        >
          <DatePicker size="large" className="w-full" format="DD MMM YYYY" />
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
          label="Notes"
          name="notes"
          rules={[
            { required: true, message: "Please enter notes" },
            {
              validator: (_, value) =>
                value == null || String(value).trim()
                  ? Promise.resolve()
                  : Promise.reject(new Error("Notes cannot be empty")),
            },
          ]}
        >
          <Input.TextArea rows={2} placeholder="E.g. Cement purchase for block A" />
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
              Add Expense
            </Button>
          </div>
        </Form.Item>
      </Form>
    </Modal>
  )
}
