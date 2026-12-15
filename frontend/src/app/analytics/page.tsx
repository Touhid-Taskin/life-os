import { UpcomingModule } from "@/components/UpcomingModule";

export default function AnalyticsPage() {
  return (
    <UpcomingModule
      title="Weekly Analytics"
      phase="Phase 4"
      description="Behavioral intelligence powered by deterministic Python metrics and Gemini interpretation—separating observed facts from hypotheses."
      capabilities={[
        "Spot repeatedly postponed tasks and inconsistent morning routines.",
        "Track focus-duration shifts and improving vs. declining habits.",
        "Run concrete 7-day behavioral experiments with measurable outcomes.",
      ]}
    />
  );
}
