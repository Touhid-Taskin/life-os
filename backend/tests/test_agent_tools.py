"""Tests for typed agent tools and strict Tier 3 HITL gating."""

from uuid import UUID, uuid4

from app.agent.approval import execute_approved_action, reject_pending_action
from app.agent.tools import ToolExecutor


def test_tier1_and_tier2_tools_and_capacity_warning(fake_db, test_user_id) -> None:
    """Verify context reads, task mutations, and generate_daily_plan overload warning."""
    uid = str(test_user_id)
    fake_db.tables["profiles"].append(
        {"id": uid, "display_name": "Arif", "timezone": "Asia/Dhaka", "daily_focus_target_mins": 120}
    )
    fake_db.tables["agent_memories"].append(
        {
            "id": "mem-1",
            "user_id": uid,
            "category": "preference",
            "content": "Prefers 90-minute morning deep work blocks",
            "provenance": "user_explicit",
            "confidence": 0.95,
            "status": "confirmed",
        }
    )
    fake_db.tables["goals"].append(
        {
            "id": "goal-1",
            "user_id": uid,
            "life_domain": "learning_career",
            "title": "Build LIFE OS",
            "status": "active",
            "priority": 5,
        }
    )

    executor = ToolExecutor(fake_db, uid)

    ctx, pending = executor.execute("get_user_context", {})
    assert pending is None
    assert ctx["profile"]["display_name"] == "Arif"
    assert len(ctx["confirmed_memories"]) == 1

    goals, _ = executor.execute("get_active_goals", {"life_domain": "learning_career"})
    assert len(goals["goals"]) == 1

    created, _ = executor.execute(
        "create_task",
        {"title": "Implement tool registry", "life_domain": "learning_career", "priority": 5, "estimated_mins": 60},
    )
    task_id = created["created_task"]["id"]

    pending_tasks, _ = executor.execute("get_pending_tasks", {})
    assert len(pending_tasks["tasks"]) == 1

    updated, _ = executor.execute("update_task", {"task_id": task_id, "status": "done"})
    assert updated["updated_task"]["completed_at"] is not None

    # Plan totaling 150 mins exceeds profile capacity of 120 mins -> returns overload_warning & stays draft
    plan_res, _ = executor.execute(
        "generate_daily_plan",
        {
            "plan_date": "2026-12-16",
            "ai_rationale": "Morning deep work + workout",
            "blocks": [
                {
                    "start_time": "08:00",
                    "end_time": "09:30",
                    "title": "Agent backend",
                    "life_domain": "learning_career",
                    "duration_mins": 90,
                },
                {
                    "start_time": "17:00",
                    "end_time": "18:00",
                    "title": "Evening run",
                    "life_domain": "physical_health",
                    "duration_mins": 60,
                },
            ],
        },
    )
    assert plan_res["plan"]["status"] == "draft"
    assert plan_res["total_planned_mins"] == 150
    assert plan_res["overload_warning"] is not None

    fetched_plan, _ = executor.execute("get_daily_plan", {"plan_date": "2026-12-16"})
    assert fetched_plan["plan"]["status"] == "draft"


def test_tier3_actions_never_mutate_before_approval(fake_db, test_user_id) -> None:
    """Tier 3 calls queue pending_actions; mutations run only on approve, never on reject."""
    uid = str(test_user_id)
    fake_db.tables["tasks"].append(
        {"id": "task-to-keep", "user_id": uid, "life_domain": "academics", "title": "Keep me", "status": "todo"}
    )
    fake_db.tables["tasks"].append(
        {"id": "task-to-delete", "user_id": uid, "life_domain": "academics", "title": "Delete me", "status": "todo"}
    )
    fake_db.tables["daily_plans"].append(
        {"id": "plan-1", "user_id": uid, "plan_date": "2026-12-16", "status": "draft", "blocks": []}
    )

    executor = ToolExecutor(fake_db, uid, agent_run_id=str(uuid4()))

    # 1. Queue delete_record -> target must STILL exist until approved
    del_res, del_pending = executor.execute(
        "delete_record",
        {
            "table_name": "tasks",
            "record_id": "task-to-delete",
            "summary": "Delete obsolete task",
            "reason": "Duplicate entry",
        },
    )
    assert del_res["status"] == "pending_approval"
    assert del_pending is not None
    assert len(fake_db.tables["tasks"]) == 2

    # Approve -> now record is deleted
    approved_del = execute_approved_action(fake_db, uid, UUID(str(del_pending.id)))
    assert approved_del.status.value == "executed"
    assert [t["id"] for t in fake_db.tables["tasks"]] == ["task-to-keep"]

    # 2. Queue approve_daily_plan and REJECT -> plan must stay 'draft'
    _, plan_pending = executor.execute(
        "approve_daily_plan",
        {"plan_date": "2026-12-16", "summary": "Approve today's plan"},
    )
    assert plan_pending is not None
    rejected = reject_pending_action(fake_db, uid, UUID(str(plan_pending.id)))
    assert rejected.status.value == "rejected"
    assert fake_db.tables["daily_plans"][0]["status"] == "draft"


def test_phase3_agent_tools_focus_habit_reflection_and_propose_memory(
    fake_db, test_user_id
) -> None:
    """Verify start/end focus auto-resolution, habit logging, reflection save, and propose_memory."""
    uid = str(test_user_id)
    run_id = str(uuid4())
    habit_id = str(uuid4())
    fake_db.tables["habits"].append(
        {
            "id": habit_id,
            "user_id": uid,
            "life_domain": "personal_dev",
            "name": "Technical reading",
            "habit_type": "reading",
            "target_per_week": 5,
            "is_active": True,
            "metadata": {},
        }
    )

    executor = ToolExecutor(fake_db, uid, agent_run_id=run_id)

    started, _ = executor.execute(
        "start_focus_session",
        {"subject": "Read LoRA paper", "planned_mins": 40, "life_domain": "learning_career"},
    )
    assert started["started_session"]["status"] == "active"

    # End without passing session_id -> auto-resolves active session
    ended, _ = executor.execute(
        "end_focus_session",
        {"interruptions_count": 0, "quality_rating": 5},
    )
    assert ended["ended_session"]["status"] == "completed"
    assert ended["ended_session"]["actual_mins"] >= 1

    logged, _ = executor.execute(
        "log_habit",
        {"habit_id": habit_id, "value_numeric": 25, "notes": "Read 25 pages"},
    )
    assert logged["habit_name"] == "Technical reading"
    assert logged["logged_entry"]["value_numeric"] == 25

    reflected, _ = executor.execute(
        "save_reflection",
        {
            "reflection_date": "2026-12-15",
            "went_well": "Completed paper reading",
            "gratitude": ["Focus", "Health", "Family"],
            "mood_score": 5,
        },
    )
    assert reflected["reflection"]["mood_score"] == 5

    mem_res, _ = executor.execute(
        "propose_memory",
        {
            "category": "preference",
            "content": "Reads ML papers best in 40-minute blocks",
            "provenance": "focus_session:2026-12-15",
            "confidence": 0.85,
        },
    )
    proposed = mem_res["proposed_memory"]
    assert proposed["status"] == "proposed"
    assert proposed["source_run_id"] == run_id
