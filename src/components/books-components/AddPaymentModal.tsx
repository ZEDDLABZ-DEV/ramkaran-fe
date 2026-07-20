/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react"
import { Modal, Form, DatePicker, Segmented, InputNumber, Input, Button } from "antd"
import dayjs, { type Dayjs } from "dayjs"
import { toast } from "react-hot-toast"
import { paymentsRepository } from "../../pages/books/paymentsRepository"
import { PAYMENT_TYPE_LABELS, type PaymentType } from "../../pages/books/types"
import { toUtcMidnightIso } from "../../pages/books/utils"

interface AddPaymentModalProps {
  open: boolean
  projectId: string
  onCancel: () => void
  /** Called after a successful creation, so the parent can re-fetch. */
  onSuccess: () => void
}

interface AddPaymentFormValues {
  date: Dayjs
  type: PaymentType
  amount: number
  referenceNumber?: string
  notes?: string
}

const TYPE_OPTIONS = (Object.keys(PAYMENT_TYPE_LABELS) as PaymentType[]).map((value) => ({
  label: PAYMENT_TYPE_LABELS[value],
  value,
}))

export const AddPaymentModal = ({ open, projectId, onCancel, onSuccess }: AddPaymentModalProps) => {
  const [form] = Form.useForm<AddPaymentFormValues>()
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      form.setFieldsValue({ date: dayjs(), type: "ADVANCE" })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const handleClose = () => {
    form.resetFields()
    onCancel()
  }

  const handleSubmit = async (values: AddPaymentFormValues) => {
    setSubmitting(true)
    try {
      await paymentsRepository.create({
        projectId,
        date: toUtcMidnightIso(values.date),
        type: values.type,
        amount: values.amount,
        referenceNumber: values.referenceNumber?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
      })
      toast.success("Payment recorded successfully")
      form.resetFields()
      onSuccess()
    } catch (err: any) {
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to record payment")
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
        <h2 className="m-0 text-lg font-semibold text-gray-800">Add Payment</h2>
        <p className="mt-1 mb-3 text-sm text-gray-400">Record a payment received from the client</p>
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
          label="Payment Type"
          name="type"
          rules={[{ required: true, message: "Please select a payment type" }]}
        >
          <Segmented block size="large" options={TYPE_OPTIONS} />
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
        <Form.Item label="Reference Number (optional)" name="referenceNumber">
          <Input size="large" placeholder="E.g. UTR / cheque number" />
        </Form.Item>
        <Form.Item label="Notes (optional)" name="notes">
          <Input.TextArea rows={2} placeholder="Any additional details" />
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
              Add Payment
            </Button>
          </div>
        </Form.Item>
      </Form>
    </Modal>
  )
}
