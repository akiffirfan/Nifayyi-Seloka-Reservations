# Coding session guide

Updated: 18 November 2026 (Asia/Kuala_Lumpur). This is the single entry point for starting/resuming and closing a session. It owns procedures and links, not a duplicate application-status summary.

## Start or resume a session

1. Use [AGENTS.md](../../AGENTS.md) already supplied in context; read it only if missing or changed. Read only **Where work stopped** and **Next assignment** in the [coordinator handoff](coordinator.md). This is the default startup context.
2. Read additional sections only when needed: PRODUCT.md for affected business rules/scope, DESIGN.md for affected UI decisions, the application guide for commands/architecture, or the data guide for menu changes. Use headings/search to select sections rather than reading whole files.
3. Read the responsible tracker's current task and relevant peer findings only for work that depends on them. Skip unrelated roles and archived logs; open history only to resolve a specific question.
4. Inspect relevant source and workspace changes. Record the requested task, owner, acceptance criteria and status concisely before editing. Recommended work is not automatic authorization. During the same session, reuse context and read only changed or newly relevant sections.

Prompt to use:

> Start using docs/agents/README.md with minimal context. Read the current coordinator handoff, then only sections and source needed for: [your task].

## Close a session

1. Update only affected role trackers with task IDs, changed files, actual checks/results, unfinished work, issues and handoffs. Unexecuted checks remain unverified.
2. Replace the coordinator's **Where work stopped** and **Next assignment** sections with the stop point and one concrete next action; aim for 150 words combined. Link role evidence rather than copying it. Record partial/blocked work explicitly. Keep detailed completed-task evidence outside these two startup sections.
3. Update PRODUCT.md only when scope/business decisions change, DESIGN.md only when UI decisions change, and technical/data/asset guides only when their subjects change. Do not refresh every file at session end.
4. Check affected documentation links. Preserve dated task evidence in docs/agents/history/ when shortening a tracker (rule: over about 30 KB or committed entries older than 5 days); retain IDs, results and provenance. Do not add another session summary or append milestones to historical root handoffs.
5. Report completed changes, actual verification, unfinished work and next action. Closing a session does not automatically commit/push code or imply production readiness.

Prompt to use:

> Close this coding session using docs/agents/README.md. Update the affected trackers and coordinator handoff, record actual checks and unfinished work, and leave a concrete next action. Update other guides only where their subject changed.

## Document ownership

| File | Owns | Update when |
| --- | --- | --- |
| [AGENTS.md](../../AGENTS.md) | Shared working rules | Working constraints change |
| This guide | Start/close procedures and links | Session process changes |
| [Coordinator](coordinator.md) | Current stop point, dependencies and next assignment | Session closes or assignment changes |
| [Frontend](frontend.md) | Implementation map, tasks and fixes | Implementation work changes |
| [Design](design.md) | Design work status and review handoff | Design work/review changes |
| [QA/reviewer](qa-review.md) | Actual verification, findings and outstanding checks | Checks/review produce evidence |
| [PRODUCT.md](../../PRODUCT.md) | Current scope, business decisions and unknowns | Product decisions change |
| [DESIGN.md](../../DESIGN.md) | Approved visuals, interactions and references | UI decisions change |
| [BACKEND.md](../../BACKEND.md) | Backend architecture, binding naming conventions, security checklist (S-rules), open backend questions | Backend decisions or reviews change |
| [Backend](backend.md) | Backend tasks (BE) and review status | Backend work changes |
| [Application guide](../../customer-view/README.md) | Commands, architecture and API/runtime boundaries | Technical usage changes |
| [Menu data guide](../../customer-view/src/data/README.md) | Import/mapping rules and data provenance | Menu data/process changes |
| [Asset sources](../../customer-view/ASSET_SOURCES.md) | Asset provenance | Assets/sources change |
| [History](history/) | Older task evidence moved out of the live trackers (frontend FE-001 to FE-226, coordinator sessions 1-10, QA-001 to QA-018, backend BE-001 to BE-030) | Only to answer a specific historical question; append when shortening a tracker |

## Tracking protocol

- Use stable role-prefixed IDs (CO/FE/DES/QA). States: proposed, ready, in progress, blocked, ready for review, done. Done requires appropriate evidence.
- Record owner, scope and acceptance criteria at task start. At completion/material change record files, fixes, results, blockers and next action, dated in Malaysia time.
- Fixes use identified, in progress, resolved or verified; include severity/file when known. Reviewer records findings, owner records resolution, reviewer records recheck.
- Each role owns its record. On-behalf-of edits name their author; developer checks do not imply independent review.
- Read relevant peers before dependencies/review. Agency Agents sources are role references, not evidence of persistent installation or automatic monitoring.
- Latest user decisions govern. Domain guides own requirements; trackers own evidence/status. Record and reconcile discrepancies with actual code rather than silently treating code as a new business decision.

## Where things live (CO-060, 18 Nov 2026)

- Live trackers hold the current map and recent tasks. At session close, move committed entries to the matching file in docs/agents/history/ only when a tracker is over about 30 KB or holds committed entries older than 5 days (user, 18 Nov 2026); otherwise leave them. Each live tracker links to its history file.
- git-ignored `tmp/` keeps working evidence that BACKEND.md and backend.md cite (security reviews, Zeoniq imports). Search tools may also hit it; skip it unless a task cites it.
- The pre-5-Nov-2026 archive, CLAUDE_HANDOFF.md and the two root pointer files were moved to the user's Desktop folder "Nifayyi old notes"; they are superseded and not needed to start a session.
