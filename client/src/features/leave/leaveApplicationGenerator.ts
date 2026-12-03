export interface LeaveApplicationDetails {
  employeeName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface GeneratedLeaveApplication {
  text: string;
  mode: "demo";
}

const openings = [
  "I am writing to request",
  "I would like to apply for",
  "Please consider my request for",
];

let variation = 0;

function formatRange(startDate: string, endDate: string) {
  const format = (value: string) => new Intl.DateTimeFormat(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
  return startDate === endDate ? format(startDate) : `${format(startDate)} to ${format(endDate)}`;
}

export async function generateLeaveApplication(
  details: LeaveApplicationDetails,
): Promise<GeneratedLeaveApplication> {
  await new Promise<void>((resolve) => window.setTimeout(resolve, 320));
  const opening = openings[variation % openings.length];
  variation += 1;

  return {
    mode: "demo",
    text: `Dear HR Team,\n\n${opening} ${details.leaveType} from ${formatRange(details.startDate, details.endDate)}.\n\nReason: ${details.reason.trim()}\n\nPlease let me know if any additional information is needed.\n\nThank you,\n${details.employeeName}`,
  };
}
