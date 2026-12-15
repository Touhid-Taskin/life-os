import { UpcomingModule } from "@/components/UpcomingModule";

export default function ChatPage() {
  return (
    <UpcomingModule
      title="AI Chat"
      phase="Phase 2"
      description="Your central Gemini-powered life agent with live SSE streaming, backend tool calling, and human-in-the-loop approval cards."
      capabilities={[
        "Ask LIFE OS to inspect goals, pending tasks, and activity history in real time.",
        "Approve or reject consequential schedule/goal changes before they are committed.",
        "Adjust today's schedule dynamically when unexpected events come up.",
      ]}
    />
  );
}
