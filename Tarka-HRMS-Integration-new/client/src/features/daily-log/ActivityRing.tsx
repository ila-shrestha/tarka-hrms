interface ActivityRingProps {
  label: string;
  value: string;
  detail: string;
  progress: number;
  color: string;
}

export default function ActivityRing({
  label,
  value,
  detail,
  progress,
  color,
}: ActivityRingProps) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const normalizedProgress = Math.max(0, Math.min(progress, 1));

  return (
    <div
      className="activity-ring"
      role="img"
      aria-label={`${label}: ${value}, ${detail}`}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="activity-ring-track" cx="50" cy="50" r={radius} />
        <circle
          className="activity-ring-value"
          cx="50"
          cy="50"
          r={radius}
          stroke={color}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - normalizedProgress)}
        />
      </svg>
      <div className="activity-ring-copy" aria-hidden="true">
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}
