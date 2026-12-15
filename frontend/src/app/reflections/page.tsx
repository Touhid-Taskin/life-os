import { UpcomingModule } from "@/components/UpcomingModule";

export default function ReflectionsPage() {
  return (
    <UpcomingModule
      title="Reflection Journal"
      phase="Phase 3"
      description="Guided evening reflection comparing planned vs. completed work, gratitude, lessons learned, and optional prayer reflection."
      capabilities={[
        "Capture what went well, what went wrong, and one key lesson each evening.",
        "Record three things you are grateful for plus optional prayer reflection.",
        "Feed validated insights cleanly into tomorrow's planning context.",
      ]}
    />
  );
}
