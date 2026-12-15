import { UpcomingModule } from "@/components/UpcomingModule";

export default function HabitsPage() {
  return (
    <UpcomingModule
      title="Habits & Wellness"
      phase="Phase 3"
      description="Consistent tracking for running, strength training, reading, prayer, and daily routines."
      capabilities={[
        "Log boolean habits alongside structured running pace/distance and strength sets/reps.",
        "Monitor weekly consistency streaks across wellness and spiritual habits.",
        "Receive realistic, sustainable habit adjustments.",
      ]}
    />
  );
}
