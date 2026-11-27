import { AlertTriangle, ArrowUpRight } from "lucide-react";
import {
  Card,
  CardContent,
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
    placeholder: "Share a blocker, dependency, or note for your manager.",
    icon: AlertTriangle,
  },
  tomorrow: {
    title: "Tomorrow’s plan",
    placeholder: "What are the most important things to pick up?",
    icon: ArrowUpRight,
  },
};

export default function LogNotesCard({ kind, value, onChange }: LogNotesCardProps) {
  const { title, placeholder, icon: Icon } = copy[kind];
  const fieldId = `daily-log-${kind}`;

  return (
    <Card className="log-notes-card">
      <CardHeader className="log-notes-header">
        <span className={`notes-icon notes-icon-${kind}`}><Icon size={17} /></span>
        <CardTitle>{title}</CardTitle>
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
      </CardContent>
    </Card>
  );
}
