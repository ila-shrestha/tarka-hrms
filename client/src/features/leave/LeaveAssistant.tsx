import { useId } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import type { LeaveApplicationDraft, LeaveType } from "./types";
import { FilePenLine, RefreshCw, Send, Sparkles } from "lucide-react";

interface LeaveAssistantProps {
  leaveTypes: LeaveType[];
  draft: LeaveApplicationDraft;
  generationError: string;
  generating: boolean;
  submitting: boolean;
  onChange: (field: keyof LeaveApplicationDraft, value: string) => void;
  onGenerate: () => void;
  onSubmit: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface AssistantFormProps extends Omit<LeaveAssistantProps, "open" | "onOpenChange"> {
  idPrefix: string;
}

function AssistantForm({
  leaveTypes,
  draft,
  generationError,
  generating,
  submitting,
  onChange,
  onGenerate,
  onSubmit,
  idPrefix,
}: AssistantFormProps) {
  const complete = Boolean(
    draft.leaveTypeId && draft.startDate && draft.endDate && draft.reason.trim(),
  );

  return (
    <div className="leave-assistant-form">
      <div className="leave-assistant-heading">
        <span className="leave-assistant-sparkle"><Sparkles size={19} /></span>
        <div>
          <span className="leave-assistant-kicker">YOUR WRITING PARTNER</span>
          <h2>Leave, made easy.</h2>
          <p>Share the details. We’ll help you put them into words.</p>
        </div>
      </div>

      <div className="leave-assistant-demo-note">Demo writing assistant · review every word before submitting</div>

      <div className="leave-assistant-fields">
        <div className="leave-form-field">
          <label htmlFor={`${idPrefix}-type`}>Leave type</label>
          <select
            id={`${idPrefix}-type`}
            value={draft.leaveTypeId}
            onChange={(event) => onChange("leaveTypeId", event.target.value)}
          >
            <option value="">{leaveTypes.length ? "Choose a leave type" : "Leave types not connected"}</option>
            {leaveTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
          </select>
        </div>

        <div className="leave-date-fields">
          <div className="leave-form-field">
            <label htmlFor={`${idPrefix}-start`}>From</label>
            <input id={`${idPrefix}-start`} type="date" value={draft.startDate} onChange={(event) => onChange("startDate", event.target.value)} />
          </div>
          <div className="leave-form-field">
            <label htmlFor={`${idPrefix}-end`}>To</label>
            <input id={`${idPrefix}-end`} type="date" value={draft.endDate} min={draft.startDate || undefined} onChange={(event) => onChange("endDate", event.target.value)} />
          </div>
        </div>

        <div className="leave-form-field">
          <label htmlFor={`${idPrefix}-reason`}>What’s the reason?</label>
          <textarea
            id={`${idPrefix}-reason`}
            value={draft.reason}
            onChange={(event) => onChange("reason", event.target.value)}
            placeholder="A few words are enough…"
            rows={3}
            maxLength={600}
          />
        </div>

        {generationError && <p className="leave-inline-error" role="alert">{generationError}</p>}

        <Button
          className="leave-generate-button"
          variant="start"
          onClick={onGenerate}
          disabled={!complete || generating}
        >
          <Sparkles size={17} /> {generating ? "Writing your application…" : draft.applicationText ? "Regenerate application" : "Generate application"}
          {draft.applicationText && !generating && <RefreshCw size={15} />}
        </Button>

        {draft.applicationText && (
          <div className="leave-application-preview">
            <div className="leave-preview-heading">
              <label htmlFor={`${idPrefix}-application`}>Review and edit your application</label>
              <FilePenLine size={16} aria-hidden="true" />
            </div>
            <textarea
              id={`${idPrefix}-application`}
              value={draft.applicationText}
              onChange={(event) => onChange("applicationText", event.target.value)}
              rows={8}
              maxLength={2400}
            />
            <p>Your application text is for review. The leave request uses the details above.</p>
            <Button
              className="leave-submit-button"
              variant="default"
              onClick={onSubmit}
              disabled={!draft.applicationText.trim() || submitting}
            >
              <Send size={16} /> {submitting ? "Submitting request…" : "Submit leave request"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LeaveAssistant(props: LeaveAssistantProps) {
  const generatedId = useId().replaceAll(":", "");
  const { open, onOpenChange } = props;

  return (
    <>
      <aside className="leave-assistant-desktop" aria-label="AI Leave Assistant">
        <AssistantForm {...props} idPrefix={`leave-desktop-${generatedId}`} />
      </aside>
      <div className="leave-assistant-mobile">
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogTrigger asChild>
            <Button className="leave-mobile-assistant-trigger" variant="start">
              <Sparkles size={17} /> Open Leave Assistant
            </Button>
          </DialogTrigger>
          <DialogContent className="leave-assistant-sheet">
            <DialogTitle className="sr-only">Leave Assistant</DialogTitle>
            <DialogDescription className="sr-only">Create and review a leave application.</DialogDescription>
            <AssistantForm {...props} idPrefix={`leave-mobile-${generatedId}`} />
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
