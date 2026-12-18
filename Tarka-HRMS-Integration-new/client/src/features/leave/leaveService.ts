import { apiRequest } from '../../lib/api';
import type {
  LeaveService,
  LeaveType,
  LeaveBalance,
  LeaveRequest,
  SubmitLeaveRequestInput,
} from './types';

interface ApiLeaveType {
  id: number;
  name: string;
}

interface ApiLeaveBalance {
  leaveTypeId: number;
  leaveType: string;
  allocatedDays: number | string;
  usedDays: number | string;
  remainingDays: number | string;
}

interface ApiLeaveRequest {
  id: number;
  leaveTypeId: number;
  leaveType: string;
  startDate: string;
  endDate: string;
  days: number | string;
  reason: string | null;
  status: string;
  createdAt: string;
}

function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;

  const result = Number(value);
  return Number.isFinite(result) ? result : null;
}

// Inclusive calendar-day calculation.
function calculateLeaveDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);

  return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
}

function mapRequest(request: ApiLeaveRequest): LeaveRequest {
  return {
    id: String(request.id),
    leaveTypeId: String(request.leaveTypeId),
    leaveTypeName: request.leaveType,
    startDate: String(request.startDate).slice(0, 10),
    endDate: String(request.endDate).slice(0, 10),
    days: toNumber(request.days),
    reason: request.reason ?? '',
    status: request.status,
    submittedAt: request.createdAt ?? null,
    canCancel: ['pending', 'approved'].includes(request.status),
  };
}

const realLeaveService: LeaveService = {
  async getLeaveTypes() {
    const result = await apiRequest('/leave/types');
    const types = result.types as ApiLeaveType[];

    return types.map(
      (type): LeaveType => ({
        id: String(type.id),
        name: type.name,
      })
    );
  },

  async getBalances() {
    const result = await apiRequest('/leave/balance/me');
    const balances = result.balances as ApiLeaveBalance[];

    return balances.map(
      (balance): LeaveBalance => ({
        leaveTypeId: String(balance.leaveTypeId),
        leaveTypeName: balance.leaveType,
        allocatedDays: toNumber(balance.allocatedDays),
        usedDays: toNumber(balance.usedDays),
        remainingDays: toNumber(balance.remainingDays),
        pendingRequests: null,
      })
    );
  },

  async getRequests() {
    const result = await apiRequest('/leave/requests/me');
    const requests = result.requests as ApiLeaveRequest[];

    return requests.map(mapRequest);
  },

  async submitRequest(input: SubmitLeaveRequestInput) {
    const days = calculateLeaveDays(input.startDate, input.endDate);

    await apiRequest('/leave/requests', {
      method: 'POST',
      body: JSON.stringify({
        leaveTypeId: Number(input.leaveTypeId),
        startDate: input.startDate,
        endDate: input.endDate,
        days,
        reason: input.reason.trim(),
      }),
    });
  },

  async cancelRequest(requestId: string) {
    await apiRequest(`/leave/requests/${encodeURIComponent(requestId)}/cancel`, {
      method: 'PATCH',
    });
  },
};

export default realLeaveService;
