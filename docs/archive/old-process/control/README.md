> **قدیمی — دستورالعمل فعال نیست.** قانون فعلی: `STANDARDS.md` و فهرست [`../SKILLS-AND-TOOLS.md`](../SKILLS-AND-TOOLS.md). این فایل فقط برای تاریخچه نگه داشته شده است.

# Version-4 — Project Control Entry

Updated: 2026-11-23. Accountable coordinator: Codex; final authority: Amir.

## مسیر مشترک شروع (Canonical Agent Entry Sequence)

برای شروع هر کار در پروژه، تمام عامل‌ها (Agents) باید ترتیب سه مرحله‌ای زیر را رعایت کنند:

1. **الف) خواندن Product Mandate:** مطالعهٔ [PRODUCT-MANDATE-2026-11-23.md](PRODUCT-MANDATE-2026-11-23.md) برای شناخت دقیق چشم‌انداز محصول، الزامات قطعی مالک، و تصمیم‌های باز و غیرقطعی. (شناخت پایه محصول از Mandate برای شروع هر کاری در پروژه لازم است، نه فقط وظایف با عنوان محصول یا معماری).
2. **ب) خواندن Task Brief و بخش مرتبط در BOARD:** مطالعهٔ شرح دقیق کار واگذارشده و بررسی وضعیت آن در [BOARD.md](BOARD.md) برای اطلاع از محدودهٔ مجاز و وضعیت زندهٔ کار جاری.
3. **ج) خواندن قواعد و اسناد فنی مرتبط قبل از اقدام:** بازخوانی دقیق فایل‌های فنی، قراردادها، نقش‌ها و آزمون‌های مرتبط بر اساس ماهیت وظیفه.

### تفکیک نقش و اعتبار اسناد:
- **Mandate (`docs/control/PRODUCT-MANDATE-2026-11-23.md`):** چشم‌انداز کانونی، الزامات تأییدشده مالک و مرز قطعی تصمیم‌های باز (مرجع اصلی بالادستی).
- **BOARD / Task Brief (`docs/control/BOARD.md`):** محدودهٔ تعریف‌شده، وضعیت و هماهنگی کارهای جاری (مجوز مستقل ایجاد نمی‌کند).
- **TEAM-AND-CONNECTIONS (`docs/control/TEAM-AND-CONNECTIONS.md`):** ماتریس نقش‌ها، منتقدهای متناظر (Critics)، گیت سازگاری معماری، پروتکل حل اختلاف و رادار فناوری.
- **FEATURES / ADR / Technical Docs (`docs/FEATURES.md`, `docs/DECISIONS.md`, و غیره):** مشخصات پیاده‌سازی رابط کاربری، قراردادهای معماری و جزییات فنی مصوب در چارچوب Mandate.
- **Reviews (`docs/control/reviews/`):** شواهد تاریخی و تصاویر لحظه‌ای (Snapshot) با تاریخ مشخص؛ این گزارش‌ها وضعیت زنده دائمی سامانه نیستند.

---

The [Company Gateway](gateway/README.md) is the portable entry for shared vision, circular team governance, skills, tools and environment boundaries.

## Operating navigation and authority boundaries

This file is the operating navigation index for active project work. It does
not override platform instructions, repository safeguards, or current user
instructions.

- **Governance safeguards** define protected paths, privacy/security rules and
  approval boundaries; neither a BOARD entry nor a task brief can bypass them.
- **BOARD** records task status, ownership and coordination; it is not a grant
  of authority.
- **Task brief** defines the bounded execution scope for one task; unresolved
  conflicts block only the affected action.
- **Role cards and SKILL.md files** provide procedures and expertise; they are
  not live agents, authenticated tools, or standing permission.
- **Historical reports and prior authorizations** are evidence inputs only;
  they never grant new authority or current acceptance.

**Canonical product vision and owner requirements:**
[PRODUCT-MANDATE-2026-11-23.md](PRODUCT-MANDATE-2026-11-23.md) — Section A is
the owner-confirmed vision; Sections B-D cover open decisions, release scope
and implementation status. Foundational understanding of the product from the
product mandate is required before beginning work on any task across the project,
not only for tasks titled product or architecture.
[docs/ROADMAP.md](../ROADMAP.md) remains the canonical feature roadmap.

Use the smallest relevant context: do not read every historical report for a
small task. Tool exposure is not authentication or approval, and a handoff
contract is not an automatic Codex-to-Cline connection. Record unavailable or
unverified runtime state as `UNKNOWN`.

## Mandatory entry protocol
Before adding or editing code, read in order:
1. Canonical [PRODUCT-MANDATE-2026-11-23.md](PRODUCT-MANDATE-2026-11-23.md) for foundational product understanding and open decisions.
2. Platform instructions, root AGENTS.md, .agents/AGENTS.md and applicable .clinerules/.
3. This file, the written task brief, and the relevant [Current board](BOARD.md) entry.
4. The selected role card, actual relevant SKILL.md, and relevant technical files.
5. Canonical [roadmap](../ROADMAP.md), relevant [architecture](../ARCHITECTURE.md), ADRs and only the history/memory evidence needed for the task. Architecture's old production-ready label is historical, not fresh proof.

Report what was read, current task ID, owner/skill, boundaries and planned acceptance checks. Missing context -> inspect read-only or flag a gap; never invent requirements. Resume after compaction from this entry and the board, not recollection alone.

## Sources and editing
This directory is a coordination overlay, not a second product roadmap. docs/ROADMAP.md remains the product source of truth; docs/ARCHITECTURE.md and ADRs describe design; code and current tests establish implementation. Conflicts must be recorded and resolved rather than silently copied. New native platforms or changes to admin scope need a product decision and ADR.

Management changes use dated history entries. Significant design changes need ADR with alternatives, security/performance/maintenance effects and rollback. Update the canonical file plus affected map/board in the same task; preserve superseded decisions with links. Git history starts only after an approved commit; until then these are editable, uncommitted files.

## Team and execution
Mandatory acceptance owner and workflow: [.agents/qa-acceptance-coordinator.md](../../.agents/qa-acceptance-coordinator.md) and [five-test gate](FIVE-TEST-GATE.md). Developer DONE is pending QA; managers must send a completed review form to independent testers and remain accountable until five PASS for the exact product revision. Documentation-only acceptance remains explicitly static.

Use [.agents/company-orchestrator.md](../../.agents/company-orchestrator.md), [team/capability map, critics and tech-radar](TEAM-AND-CONNECTIONS.md) and existing specialist cards. Each role pairs with a counter-role critic; technical changes must clear the architecture compatibility gate; disputes follow the two-round protocol. Codex decomposes and reviews and may execute a bounded task when authorized. Cline may implement an exact authorized task only when its live availability is verified for that task; a handoff does not prove a connection. One executor per owned edit area; parallelism only for independent tasks with disjoint ownership. Unrelated skill or unsupported claim -> NEEDS REVISION and correct reassignment, not fabricated consensus.

Clean delivery requires small cohesive changes, existing helpers before new abstractions/dependencies, clear names/types, input validation, error/loading/empty states, tenant/role isolation, no secrets and no unrelated refactors. Run checks appropriate to behavior; meaningful regression evidence for defects, browser evidence for UI, device/build evidence for native platforms. A green test suite alone does not prove product completeness or authorize release.

Current runtime restriction: do not start/restart app, Docker, DB or emulators without renewed user scope. Coordinator setup does not authorize product implementation or runtime recovery.

## Bounded autonomy and responsible disagreement
Requested explicitly by Amir on 2026-10-25. Advance authorized, reversible work directly through verified channels without making Amir relay prompts. Every task records allowed outputs/actions, owner, time/retry limits and evidence; cost, private data and release boundaries remain explicit. Missing permission stops only dependent actions, not useful independent work. No extra service, spending, credentials or publication follows from this principle.

Challenge low-priority, unsupported or risky requests before consequential implementation. Record the requested goal, evidence and uncertainty, opportunity cost, a smaller alternative, recommendation and evidence that would reverse it. Preserve the request in the board as deferred/proposed; do not silently delete, substitute or claim Amir approved a different business goal. Amir retains final authority.

Sales-to-design handoff: [SALES-UX-001](tasks/SALES-UX-001.md). These principles are procedural instructions, not a technical sandbox or a promise of perfect decisions.

2026-10-26 current-scope update: Amir explicitly requested completion to operational,presentation-ready usability after the concrete RUN001 local-runtime request. Isolated local runtime/app/API/frontend/test DB execution is now authorized for that goal; earlier no-start restriction above is superseded for this bounded local environment. No real-data migration,external accounts/credentials/payment,installation or release authority follows. See RUN001 task and current BOARD.
