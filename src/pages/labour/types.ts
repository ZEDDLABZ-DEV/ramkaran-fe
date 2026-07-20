/* eslint-disable @typescript-eslint/no-explicit-any */

export interface Labour {
  id: string
  name: string
  address?: string
  phone?: string
  email?: string
  age?: number | null
  gender?: string
  aadhaarNumber?: string
  aadhaarFrontUrl?: string
  aadhaarBackUrl?: string
  panNumber?: string
  panFrontUrl?: string
  panBackUrl?: string
  rateDayShift?: number
  rateEveningShift?: number
  rateNightShift?: number
  rateLateNightShift?: number
  skills?: string[]
  experience?: string | number
  status?: string
  verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED'
  createdAt?: string
  updatedAt?: string
}

/** Advance payment given to a labour against a project (`/labour-attendance/advances`). */
export interface LabourAdvance {
  id: string
  projectId: string
  labourId: string
  amount: number
  date: string
  notes?: string
  givenById?: string
  createdAt?: string
}

export interface LabourAdvanceList {
  totalAmount: number
  count: number
  advances: LabourAdvance[]
}

export const parseLabourAdvance = (raw: any): LabourAdvance => ({
  id: String(raw?.id ?? raw?._id ?? ''),
  projectId: raw?.projectId ?? '',
  labourId: raw?.labourId ?? '',
  amount: Number(raw?.amount) || 0,
  date: raw?.date ?? '',
  notes: typeof raw?.notes === 'string' && raw.notes.trim() ? raw.notes : undefined,
  givenById: raw?.givenById ?? undefined,
  createdAt: raw?.createdAt ?? undefined,
})
