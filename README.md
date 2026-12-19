# Connected University — Admissions Campaign Manager

A full-stack Next.js (App Router, TypeScript) + PostgreSQL + Prisma application for **Connected University** (`connected.example.edu`) to plan, validate, approve, and launch compliant higher-education admissions event campaigns.

---

## Quick Start (≤ 5 Commands)

```bash
git clone <repo-url> edmo && cd edmo
pnpm install
cp .env.example .env        # Set DATABASE_URL & AUTH_SECRET
pnpm prisma migrate dev     # Creates tables in PostgreSQL
pnpm dev                    # Starts http://localhost:3000
```

Optional commands:
- **Run tests (12 Vitest specs):** `pnpm test`
- **Seed sample campaign:** `pnpm prisma db seed`
- **Production build:** `pnpm build`

---

## Demo Personas & Server-Side RBAC

Use the top-bar **Persona Switcher** to toggle between two seeded roles backed by an HMAC-signed `HttpOnly` cookie (`POST /api/auth/switch`):

| Persona | Email | Role | Access |
| :--- | :--- | :--- | :--- |
| **Maya Chen** | `maya.chen@connected.example.edu` | `MARKETING` | Full access to brief creation, channel planning, draft editing, compliance approval, and launch. |
| **David Miller** | `david.miller@connected.example.edu` | `ADMISSIONS_ADVISOR` | Sees an **Access Restricted** view in the UI and receives `403 Forbidden` + `ACCESS_DENIED` audit log on all `/api/campaigns/*` routes. |

### Verify Server-Side `403 Forbidden` via `curl`

```bash
# 1. Switch to ADMISSIONS_ADVISOR and save cookie
curl -s -c /tmp/advisor.cookies -X POST \
  -H "Content-Type: application/json" \
  -d '{"role":"ADMISSIONS_ADVISOR"}' \
  http://localhost:3000/api/auth/switch

# 2. Attempt protected campaign endpoint -> returns HTTP 403
curl -i -b /tmp/advisor.cookies http://localhost:3000/api/campaigns
```

---

## Architecture & Data Model

```text
+-------------------------------------------------------------------+
| Next.js App Router UI (app/page.tsx + components/)                |
|  - 4-Step Stepper: Brief -> Plan -> Drafts & Checks -> Launch     |
|  - Copilot Chat Panel (Confirm-Before-Execute) + Audit Drawer     |
+---------------------------------+---------------------------------+
                                  | HTTP (Signed HttpOnly Cookie)
+---------------------------------v---------------------------------+
| Next.js Route Handlers (app/api/**)                               |
|  - lib/auth/rbac.ts      (Server-enforced MARKETING role guard)   |
|  - lib/domain/           (Compliance, CPR math, State Machine)    |
|  - lib/ai/               (TemplateContentGenerator / LLM mode)    |
|  - lib/audit.ts          (Centralized AuditLog writer)            |
+---------------------------------+---------------------------------+
                                  | Prisma ORM
+---------------------------------v---------------------------------+
| PostgreSQL (5 Relational Tables)                                  |
|  Campaign 1---* ChannelOption 1---* CampaignAsset                 |
|     |                                                             |
|     +---1 LaunchRecord          +---* AuditLog                    |
+-------------------------------------------------------------------+
```

### Entities (`prisma/schema.prisma`)
- **`Campaign`**: Event brief, `registrationGoal`, `paidBudget`, and lifecycle `status` (`BRIEF_CREATED` → `PLAN_APPROVED` → `DRAFTS_IN_REVIEW` → `LAUNCHED`).
- **`ChannelOption`**: Channel benchmarks (`GOOGLE_SEARCH`, `LINKEDIN_ADS`, `META_ADS`, `RETARGETING`, `EMAIL_NURTURE`, `ORGANIC_SOCIAL`), CPR, allocated budget, and `estimatedRegistrations`.
- **`CampaignAsset`**: `AD_COPY`, `LANDING_PAGE`, and `REGISTRATION_FORM` JSONB payloads with `status` (`DRAFT` | `APPROVED`) and `version`.
- **`LaunchRecord`**: Immutable launch snapshot (`liveUrl`, `channelSummary`, `launchedBy`, `launchedAt`).
- **`AuditLog`**: Full trail of `BRIEF_CREATED`, `PLAN_APPROVED`, `DRAFTS_GENERATED`, `ASSET_EDITED`, `ASSET_REGENERATED`, `ASSET_APPROVED`, `APPROVAL_BLOCKED`, `CAMPAIGN_LAUNCHED`, and `ACCESS_DENIED`.

---

## Key Engineering Decisions

1. **PostgreSQL + Prisma over local SQLite/JSON files:** Vercel serverless functions have an ephemeral filesystem; Postgres ensures state persists across cold starts and page reloads.
2. **Stale-approval invalidation (`APPROVED` → `DRAFT`):** Any `PATCH` edit or `POST` regeneration on an already-`APPROVED` asset automatically resets its status to `DRAFT` and increments `version`, preventing unreviewed edits from reaching launch.
3. **Swappable `CampaignContentGenerator` interface (`lib/ai/`):** `TemplateContentGenerator` runs offline deterministically using `variationSeed`, while `LlmContentGenerator` activates when `CONTENT_GENERATOR_PROVIDER=llm` and `LLM_API_KEY` are set (with Zod schema validation and clean fallback).
4. **US Higher-Ed Compliance Rules (`lib/domain/compliance.ts`):**
   - Channel character limits (Google Search `30`/`90`, LinkedIn `70`/`150`, Meta/Retargeting `40`/`125`, Email `60`).
   - US Dept. of Education / FTC misrepresentation checks blocking phrases like `guaranteed admission`, `100% job placement guaranteed`, `automatic acceptance`, and `promised salary`.
   - CAN-SPAM / TCPA check requiring an enabled email consent field with non-empty consent copy on the registration form.
5. **Defensive Launch Gate (`409 Conflict`):** `POST /api/campaigns/[id]/launch` verifies every required asset is `APPROVED` and re-runs `checkAssetCompliance()` before transitioning to `LAUNCHED`.

---

## What I Would Build Next

- Live **Meta Marketing API** and **Google Ads API** adapters for automated campaign publishing.
- **SSO / OIDC** integration with fine-grained campus/department RBAC.
- Multi-step **Legal / Dean Approval** workflows for regulated degree programs.
- **UTM tracking** and post-launch Cost-Per-Lead (CPL) / enrollment attribution dashboards.
- Webhook sync to **Slate** or **Salesforce Education Cloud**.

---

## AI Tools Disclosure

AI coding assistance was used to accelerate project scaffolding, Prisma boilerplate, UI component layout, and Vitest test generation. All domain logic, US higher-ed compliance rules, RBAC enforcement, and state-machine approval gates were manually reviewed and verified against the test suite (`pnpm test`) and live endpoints.
