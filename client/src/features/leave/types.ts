export interface LeaveType {
  id: string;
  name: string;
}

export interface LeaveBalance {
  leaveTypeId: string;
  leaveTypeName: string;
  allocatedDays: number | null;
  usedDays: number | null;
  remainingDays: number | null;
  pendingRequests: number | null;
}

export interface LeaveRequest {
  id: string;
  leaveTypeId: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  days: number | null;
  reason: string;
  status: string;
  submittedAt: string | null;
  canCancel: boolean;
}

export interface SubmitLeaveRequestInput {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface LeaveApplicationDraft extends SubmitLeaveRequestInput {
  applicationText: string;
}

export interface LeaveService {
  getLeaveTypes: () => Promise<LeaveType[]>;
  getBalances: () => Promise<LeaveBalance[]>;
  getRequests: () => Promise<LeaveRequest[]>;
  submitRequest: (input: SubmitLeaveRequestInput) => Promise<void>;
  cancelRequest: (requestId: string) => Promise<void>;
}

export type LeaveRequestStatus = "pending" | "approved" | "rejected" | "cancelled" | "other";
