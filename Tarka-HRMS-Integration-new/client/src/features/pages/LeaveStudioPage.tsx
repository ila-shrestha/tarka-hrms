"use client";

import { useState } from "react";
import { AlertCircle, Check, RotateCw, Sparkles } from "lucide-react";
import { Button } from "../../components/ui/button";
import LeaveAssistant from "../leave/LeaveAssistant";
import LeaveBalances from "../leave/LeaveBalances";
import LeaveCalendar from "../leave/LeaveCalendar";
import LeaveHistory from "../leave/LeaveHistory";
import { generateLeaveApplication } from "../leave/leaveApplicationGenerator";
import { useLeaveStudio } from "../leave/useLeaveStudio";
import type { LeaveApplicationDraft } from "../leave/types";
import { employee } from "../../data/employee";
import { useEmployeeProfile } from "../../contexts/EmployeeProfileContext";
const emptyDraft: LeaveApplicationDraft = {
  leaveTypeId: "",
  startDate: "",
  endDate: "",
  reason: "",
  applicationText: "",
};

export default function LeaveStudioPage() {
  const leave = useLeaveStudio();
  const { employee } = useEmployeeProfile();
  const [draft, setDraft] = useState<LeaveApplicationDraft>(emptyDraft);
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");
  const [assistantOpen, setAssistantOpen] = useState(false);

  function updateDraft(field: keyof LeaveApplicationDraft, value: string) {
    setDraft((current) => ({
      ...current,
      [field]: value,
      ...(field === "applicationText" ? {} : { applicationText: "" }),
    }));
    if (field !== "applicationText") setGenerationError("");
  }

  function validateDraft() {
    if (!draft.leaveTypeId || !draft.startDate || !draft.endDate || !draft.reason.trim()) {
      return "Choose a leave type, enter both dates, and add a reason.";
    }
    if (draft.startDate > draft.endDate) return "The end date must be on or after the start date.";
    if (draft.startDate.slice(0, 4) !== draft.endDate.slice(0, 4)) {
      return "A leave request can’t cross calendar years.";
    }
    if (!leave.leaveTypes.some((type) => type.id === draft.leaveTypeId)) {
      return "Choose a valid leave type.";
    }
    return "";
  }

  async function handleGenerate() {
    const validationError = validateDraft();
    if (validationError) {
      setGenerationError(validationError);
      return;
    }
    const leaveType = leave.leaveTypes.find((item) => item.id === draft.leaveTypeId);
    if (!leaveType) return;

    setGenerationError("");
    setGenerating(true);
    try {
      const result = await generateLeaveApplication({
        employeeName: employee.name,
        leaveType: leaveType.name,
        startDate: draft.startDate,
        endDate: draft.endDate,
        reason: draft.reason,
      });
      setDraft((current) => ({ ...current, applicationText: result.text }));
    } catch {
      setGenerationError("The writing assistant could not prepare a draft. Please try again.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmit() {
    const validationError = validateDraft();
    if (validationError) {
      setGenerationError(validationError);
      return;
    }
    if (!draft.applicationText.trim()) {
      setGenerationError("Generate and review your application before submitting.");
      return;
    }

    const submitted = await leave.submitRequest({
      leaveTypeId: draft.leaveTypeId,
      startDate: draft.startDate,
      endDate: draft.endDate,
      reason: draft.reason.trim(),
    });
    if (submitted) {
      setDraft(emptyDraft);
      setGenerationError("");
      setAssistantOpen(false);
    }
  }

  return (
    <main className="leave-studio-page">
      <header className="leave-studio-heading">
        <div>
          <span className="leave-studio-overline"><Sparkles size={15} /> TIME OFF, YOUR WAY</span>
          <h1>Leave Studio</h1>
          <p>Your time. Your plans. Your choice.</p>
        </div>
        {/* <div className="leave-demo-label"><span aria-hidden="true" /> Temporary preview · leave API not connected</div> */}
      </header>

      {leave.error && (
        <div className="leave-message leave-message-error" role="alert">
          <AlertCircle size={18} /> <span>{leave.error}</span>
          <Button variant="ghost" onClick={() => void leave.refresh()}><RotateCw size={15} /> Retry</Button>
        </div>
      )}
      {leave.notice && (
        <div className="leave-message leave-message-success" role="status">
          <Check size={18} /> <span>{leave.notice}</span>
          <button type="button" aria-label="Dismiss message" onClick={leave.dismissMessages}>×</button>
        </div>
      )}

      <div className="leave-studio-layout">
        <div className="leave-studio-main-column">
          <LeaveBalances balances={leave.balances} loading={leave.loading} />
          <LeaveCalendar requests={leave.requests} loading={leave.loading} />
          <LeaveHistory
            requests={leave.requests}
            loading={leave.loading}
            cancellingId={leave.cancellingId}
            onCancel={(requestId) => void leave.cancelRequest(requestId)}
          />
        </div>

        <LeaveAssistant
          leaveTypes={leave.leaveTypes}
          draft={draft}
          generationError={generationError}
          generating={generating}
          submitting={leave.submitting}
          onChange={updateDraft}
          onGenerate={() => void handleGenerate()}
          onSubmit={() => void handleSubmit()}
          open={assistantOpen}
          onOpenChange={setAssistantOpen}
        />
      </div>
    </main>
  );
}
