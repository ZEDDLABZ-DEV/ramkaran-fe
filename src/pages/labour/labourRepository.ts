/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request } from '../../utils/Request';
import { parseLabourAdvance, type Labour, type LabourAdvanceList } from './types';

const unwrap = (res: any): any => (res && res.data !== undefined ? res.data : res);

export const labourRepository = {
  async list(): Promise<Labour[]> {
    const res: any = await Request.get('/v1/api/users/list/labours');
    const rows = unwrap(res);
    return Array.isArray(rows) ? rows : [];
  },

  /**
   * The backend does not expose a single-labour GET endpoint, so we resolve
   * the record from the list response.
   */
  async getById(labourId: string): Promise<Labour | null> {
    const rows = await this.list();
    return rows.find((l: any) => String(l.id ?? l._id) === String(labourId)) ?? null;
  },
};

export interface AdvanceFilters {
  projectId?: string;
  labourId?: string;
  /** YYYY-MM-DD */
  startDate?: string;
  /** YYYY-MM-DD */
  endDate?: string;
}

export interface CreateAdvancePayload {
  projectId: string;
  labourId: string;
  amount: number;
  /** YYYY-MM-DD, defaults to today on the backend */
  date?: string;
  notes?: string;
}

/** Labour advances API (`/v1/api/labour-attendance/advances`). */
export const advancesRepository = {
  async list(filters: AdvanceFilters = {}): Promise<LabourAdvanceList> {
    const params: Record<string, string> = {};
    if (filters.projectId) params.projectId = filters.projectId;
    if (filters.labourId) params.labourId = filters.labourId;
    if (filters.startDate) params.startDate = filters.startDate;
    if (filters.endDate) params.endDate = filters.endDate;

    const res: any = await Request.get('/v1/api/labour-attendance/advances', { params });
    const data = unwrap(res) ?? {};
    const advances = (Array.isArray(data.advances) ? data.advances : []).map(parseLabourAdvance);
    return {
      totalAmount: Number(data.totalAmount) || 0,
      count: Number(data.count) || advances.length,
      advances,
    };
  },

  async create(payload: CreateAdvancePayload): Promise<void> {
    await Request.post('/v1/api/labour-attendance/advances', payload);
  },

  async remove(advanceId: string): Promise<void> {
    await Request.delete(`/v1/api/labour-attendance/advances/${advanceId}`);
  },
};
