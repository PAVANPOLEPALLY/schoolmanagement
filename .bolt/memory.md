# Project memory

## Product intent & audience

- Multi-tenant school management platform ("Bolt"-built MVP, Next.js) serving four roles end-to-end: **Super Admin** (platform owner), **School Admin**, **Teacher**, **Parent**.
- Feature scope includes: parent portal (results with per-subject charts + downloadable PDF report card, attendance record with present/absent/late/half-day summary, homework, announcements), super admin area (school approval/rejection/suspension/activation with search & status filters, platform settings), dashboards per role.
- Demo accounts exist for each role (e.g. platform-owner@demo.edu, admin@sunrise.edu, teacher.sunitha@sunrise.edu, parent@sunrise.edu — password Password123!), suggesting demo-data-driven testing/preview workflows.

## Brand personality & voice

- Product aims for a polished, production-grade SaaS feel (per `.bolt/prompt`: beautiful, fully featured, not cookie-cutter) — no specific brand name/voice established yet.

## Visual design & UX direction

- Stack conventions: Tailwind CSS, shadcn/ui components, lucide-react icons (lucide used for logos), JSX syntax.
- Shared sidebar layout pattern adopted; duplicate dashboards are being consolidated onto the shared sidebar (super admin dashboard migrated as precedent).
- Role-guarded layouts: separate layout for super admin area enforcing role access.
- Admin tables follow a pattern of search + status filters plus inline row actions (approve/reject/suspend/activate).
- Results/reporting uses per-subject charts; parent-facing pages favor summary stats (attendance breakdown) plus record lists.

## Decisions, constraints & rationale

- Framework: Next.js with Server Components; client components require "use client" directive when using hooks (per `.bolt/prompt`, not restated further).
- No extra UI/icon/theme packages unless necessary or requested.
- Shared "my children" data logic moved out of a page file into a reusable module.
- TypeScript compile target raised to fix type errors; DB client made tolerant of build-time environment (no live DB during builds).
- Database rules: super admins granted write access to platform settings table (was read-only).
- Build passes cleanly (26 pages); only remaining note is a harmless third-party library warning.
- Known gap: app verified via build only — no manual click-through testing of live screens yet.

## Open questions & assumptions

- Actual runtime behavior of all role flows is unverified; awaiting user feedback from hands-on testing.
- Brand name, color palette, and typography identity not yet established.
- Assumed multi-school tenancy model where super admin approves/onboards schools; per-school data isolation details not yet confirmed.