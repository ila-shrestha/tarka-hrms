import { motion } from "motion/react";
import { Activity, Coffee, Play, Square, Timer } from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";
import { formatDuration } from "../../hooks/useWorkSessions";

export default function WorkTimer({ isWorking, isOnBreak, startAt, elapsed, onStart, onEnd, onStartBreak, onEndBreak, loading }) {
  const progress = Math.min((elapsed / (8 * 3600)) * 100, 100);
  const radius = 102;
  const circumference = 2 * Math.PI * radius;
  return (
    <Card className="work-timer-card">
      <div className="timer-glow" aria-hidden="true" />
      <div className="timer-card-heading">
        <div>
          <span className="eyebrow timer-eyebrow">TODAY’S FOCUS</span>
          <h2>{isOnBreak ? "You’re on a break" : isWorking ? "You’re on the clock" : "Make today count."}</h2>
          <p>{isOnBreak ? "Your break is recorded; productive time is paused." : isWorking ? "Your time is being recorded." : "Start a session when you’re ready to focus."}</p>
        </div>
        <span className="timer-icon"><Timer size={20} /></span>
      </div>
      <div className="timer-center">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="timer-ring" role="img" aria-label={`${formatDuration(elapsed)} worked, ${Math.round(progress)} percent of an eight hour day`}>
                <svg viewBox="0 0 240 240" aria-hidden="true">
                  <circle className="ring-track" cx="120" cy="120" r={radius} />
                  <motion.circle className="ring-progress" cx="120" cy="120" r={radius}
                    strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress / 100)}
                    initial={false} animate={{ strokeDashoffset: circumference * (1 - progress / 100) }} transition={{ duration: 0.8, ease: "easeOut" }} />
                </svg>
                <div className="ring-content">
                  <span className="timer-time" aria-live="off">{formatDuration(elapsed)}</span>
                  <span className="timer-caption">{isWorking ? "CURRENT SESSION" : "HOURS : MIN : SEC"}</span>
                  {isWorking && <Badge variant="active"><span className="live-dot" /> LIVE</Badge>}
                </div>
              </div>
            </TooltipTrigger>
            <TooltipContent>Progress toward an 8 hour workday</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <div className="timer-controls">
        {isWorking ? <>{isOnBreak ? <Button variant="start" onClick={onEndBreak} disabled={loading}><Play size={16} fill="currentColor" /> End break</Button> : <Button variant="outline" onClick={onStartBreak} disabled={loading}><Coffee size={16} /> Start break</Button>}<Button variant="end" onClick={onEnd} disabled={loading}><Square size={16} fill="currentColor" /> End work</Button></>
          : <Button variant="start" onClick={onStart} disabled={loading}><Play size={17} fill="currentColor" /> Start work</Button>}
      </div>
      <p className="timer-started">{isWorking && startAt ? <><Activity size={14} /> Session started at {new Date(startAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</> : "Your start and end times are saved automatically."}</p>
    </Card>
  );
}
