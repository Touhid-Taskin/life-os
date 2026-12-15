import { UpcomingModule } from "@/components/UpcomingModule";

export default function RoadmapPage() {
  return (
    <UpcomingModule
      title="Learning Roadmap"
      phase="Phase 4"
      description="Structured tracking for your AI/ML curriculum, technical engineering builds, research papers, and higher-study prep."
      capabilities={[
        "Manage technical milestones and research paper reading queues.",
        "Connect study sessions directly to long-term career goals.",
        "Get next-activity recommendations based on recent progress.",
      ]}
    />
  );
}
