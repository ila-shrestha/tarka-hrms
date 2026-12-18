import type { LeaveService } from "./types";

function delay() {
  return new Promise<void>((resolve) => window.setTimeout(resolve, 140));
}

/** Temporary empty response while operation routes and wire contracts are unavailable. */
const temporaryLeaveService: LeaveService = {
  async getLeaveTypes() {
    await delay();
    return [];
  },
  async getBalances() {
    await delay();
    return [];
  },
  async getRequests() {
    await delay();
    return [];
  },
  async submitRequest() {
    await delay();
    throw new Error("Leave requests are unavailable until the backend API contract is connected.");
  },
  async cancelRequest() {
    await delay();
    throw new Error("Leave request actions are unavailable until the backend API contract is connected.");
  },
};

export default temporaryLeaveService;
