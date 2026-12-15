import { UpcomingModule } from "@/components/UpcomingModule";

export default function PlannerPage() {
  return (
    <UpcomingModule
      title="Daily Planner"
      phase="Phase 2"
      description="Realistic time-blocked daily planning grounded in your energy schedule, pending tasks, and deadlines."
      capabilities={[
        "Generate draft daily schedules without overloading your available hours.",
        "Modify time blocks interactively before clicking Approve.",
        "Re-plan your afternoon cleanly whenever priorities shift.",
      ]}
    />
  );
}
