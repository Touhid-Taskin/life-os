import { UpcomingModule } from "@/components/UpcomingModule";

export default function FocusPage() {
  return (
    <UpcomingModule
      title="Focus Tracker"
      phase="Phase 3"
      description="Deep-work session timer with interruption logging, daily/weekly focus totals, and recovery coaching."
      capabilities={[
        "Start and complete timed focus sessions linked to specific tasks and life domains.",
        "Track interruption count and distraction triggers.",
        "Review daily and weekly deep-work totals against your target.",
      ]}
    />
  );
}
