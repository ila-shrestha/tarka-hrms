import { AlertTriangle, ArrowUpRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";

interface LogNotesCardProps {
  kind: "blockers" | "tomorrow";
  value: string;
  onChange: (value: string) => void;
}

const copy = {
  blockers: {
    title: "Challenges & blockers",
    description: "Anything that slowed progress or needs support?",
    placeholder: "Share a blocker, dependency, or note for your manager.",
    icon: AlertTriangle,
  },
  tomorrow: {
    title: "Tomorrow’s plan",
    description: "Set a clear starting point for the next workday.",
    placeholder: "What are the most important things to pick up?",
    icon: ArrowUpRight,
  },
};

export default function LogNotesCard({ kind, value, onChange }: LogNotesCardProps) {
  const { title, description, placeholder, icon: Icon } = copy[kind];
  const fieldId = `daily-log-${kind}`;

  return (
    <Card className="log-notes-card">
      <CardHeader className="log-notes-header">
        <span className={`notes-icon notes-icon-${kind}`}><Icon size={17} /></span>
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <label className="sr-only" htmlFor={fieldId}>{title}</label>
        <textarea
          id={fieldId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          rows={4}
          maxLength={1200}
        />
        <div className="note-character-count">{value.length}/1200</div>
      </CardContent>
    </Card>
  );
}
