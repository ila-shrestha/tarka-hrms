import type {
  AttendanceBreakRecord,
  AttendanceHistoryRecord,
  AttendanceService,
  AttendanceViewState,
} from "./types";

function dateAtDayOffset(dayOffset: number, hour: number, minute: number) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function isoAtDayOffset(dayOffset: number, hour: number, minute: number) {
  return dateAtDayOffset(dayOffset, hour, minute).toISOString();
}

function makeHistoryRecord(
  dayOffset: number,
  checkInHour: number,
  checkInMinute: number,
  checkOutHour: number,
  checkOutMinute: number,
  duration: string,
): AttendanceHistoryRecord {
  const date = dateAtDayOffset(dayOffset, 12, 0);
  return {
    id: `demo-${date.toISOString().slice(0, 10)}`,
    date: date.toISOString(),
    checkInAt: isoAtDayOffset(dayOffset, checkInHour, checkInMinute),
    checkOutAt: isoAtDayOffset(dayOffset, checkOutHour, checkOutMinute),
    status: "Present",
    duration,
    breaks: [
      {
        startedAt: isoAtDayOffset(dayOffset, 12, 30),
        endedAt: isoAtDayOffset(dayOffset, 13, 0),
      },
    ],
  };
}

let currentState: AttendanceViewState = {
  status: "not-checked-in",
  checkInAt: null,
  checkOutAt: null,
  summary: [],
};

let currentBreakStart: string | null = null;
let currentBreaks: AttendanceBreakRecord[] = [];

let history: AttendanceHistoryRecord[] = [
  makeHistoryRecord(-1, 9, 4, 17, 36, "8h 02m"),
  makeHistoryRecord(-2, 9, 12, 17, 42, "8h 00m"),
  makeHistoryRecord(-3, 8, 57, 17, 28, "8h 01m"),
  makeHistoryRecord(-4, 9, 1, 17, 31, "8h 00m"),
];

function delay() {
  return new Promise<void>((resolve) => window.setTimeout(resolve, 220));
}

function copyState(): AttendanceViewState {
  return { ...currentState, summary: [...currentState.summary] };
}

const mockAttendanceService: AttendanceService = {
  async getState() {
    await delay();
    return copyState();
  },
  async checkIn() {
    await delay();
    if (currentState.status !== "not-checked-in") {
      throw new Error("You are already checked in for today.");
    }
    currentState = {
      status: "working",
      checkInAt: new Date().toISOString(),
      checkOutAt: null,
      summary: [],
    };
    currentBreakStart = null;
    currentBreaks = [];
  },
  async startBreak() {
    await delay();
    if (currentState.status !== "working") {
      throw new Error("A break can only start while you are checked in.");
    }
    currentBreakStart = new Date().toISOString();
    currentState = { ...currentState, status: "on-break" };
  },
  async endBreak() {
    await delay();
    if (currentState.status !== "on-break" || !currentBreakStart) {
      throw new Error("There is no active break to end.");
    }
    currentBreaks = [
      ...currentBreaks,
      { startedAt: currentBreakStart, endedAt: new Date().toISOString() },
    ];
    currentBreakStart = null;
    currentState = { ...currentState, status: "working" };
  },
  async checkOut() {
    await delay();
    if (currentState.status !== "working" && currentState.status !== "on-break") {
      throw new Error("Check in before checking out.");
    }
    const checkedOutAt = new Date().toISOString();
    if (currentBreakStart) {
      currentBreaks = [
        ...currentBreaks,
        { startedAt: currentBreakStart, endedAt: checkedOutAt },
      ];
      currentBreakStart = null;
    }
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    history = [
      {
        id: `demo-${today.toISOString().slice(0, 10)}`,
        date: today.toISOString(),
        checkInAt: currentState.checkInAt,
        checkOutAt: checkedOutAt,
        status: "Present",
        duration: null,
        breaks: [...currentBreaks],
      },
      ...history.filter((record) => record.id !== `demo-${today.toISOString().slice(0, 10)}`),
    ];
    currentState = {
      status: "checked-out",
      checkInAt: currentState.checkInAt,
      checkOutAt: checkedOutAt,
      summary: [],
    };
  },
  async getHistory() {
    await delay();
    return history.map((record) => ({ ...record, breaks: record.breaks.map((item) => ({ ...item })) }));
  },
};

export default mockAttendanceService;
