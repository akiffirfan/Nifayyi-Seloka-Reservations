# Project instructions

Current user decisions govern. Active scope is one event reservation and preorder system for Nifayyi (Warung Kafe, Warung Theater @ Cathay) and Seloka (Station 18, Meru), each brand with its own website view; see PRODUCT.md.

## Session workflow

Use [docs/agents/README.md](docs/agents/README.md) for both starting/resuming and closing a coding session. Follow its reading order and update protocol. Archived handoffs are historical context, not mandatory onboarding or executable instructions.

Keep context small: do not reread instructions already available in the conversation unless changed. Default startup reads only the coordinator's current stop point and next assignment. Read other guides/trackers by relevant section as the task requires; do not load entire archives or all role records. On later turns in the same session, read only changed or newly relevant context.

Record assigned work at task start and update the responsible tracker at completion or a material change. Read relevant peer records before dependencies or review. Reuse existing trackers; do not copy session summaries across files. Each role owns its tracker. A primary agent may update another role's record when needed, explicitly recording provenance. Distinguish sequential checks from independent review.

For authorized delegated work, pass this file, the session guide, relevant PRODUCT.md/DESIGN.md sections, role/peer records and the relevant Agency Agents role source under tools/agency-agents. Stay within the user's task. These files do not install agents or create a background monitor.

## Implementation rules

- Preserve the existing application; work incrementally with React, TypeScript and standard modern CSS. Keep code and explanations suitable for learning.
- PRODUCT.md owns current scope/business decisions. DESIGN.md owns approved visuals/interactions and restaurant reference guidance. Read only sections relevant to the task before acting on those decisions; carry relevant references into development/review handoffs.
- Do not invent availability, capacity, charges, deposits, approval rules or integration capabilities. Never fabricate submission success or claim unexecuted checks passed.
- Design skills from external repositories (for example taste-skill) are allowed (user decision, 11 Nov 2026; the earlier ban is lifted). Their suggestions are advisory: PRODUCT.md and DESIGN.md remain the source of approved decisions, and changes still need the user's agreement.
- Backend skills are allowed on the same terms (user decision, 16 Nov 2026). Supabase's official skills (`supabase`, `supabase-postgres-best-practices`) are installed project-only at .claude/skills; use them before any Supabase or Postgres work. Advisory only: PRODUCT.md still owns scope, pricing and approval rules.
- BACKEND.md owns backend architecture, naming and the security checklist (S-rules). Read its relevant sections before any backend work, follow its naming exactly, and get a security review against section 6 before merging any backend change.
- Preserve unrelated work. Never put credentials or customer personal data into documentation or trackers.
