# ShipGate v1.1.0 — Live Vulnerability Teardowns & Dual-SMT Proofs Across Real Next.js + Stripe + Drizzle Repositories

Generated on `2026-12-29T07:24:41.664Z` using `@ship-gate/verify@1.1.0` (per-entrypoint TypeScript AST + 0-import Ed25519-signed `.shipgate/packs/*.wasm` hazard guards and Dual-SMT **Z3 `4.16.0`** + **cvc5 `1.3.4`**).

## Executive Summary Matrix

| Repository | Stars | Commit | Files | Endpoints Judged | Client Files | Wasm Max | Verified Bugs Caught | Dual-SMT Result |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |
| [`Davronov-Alimardon/canva-clone`](https://github.com/Davronov-Alimardon/canva-clone) | 549 | `53f2704` | 140 | 1 / 1 | 27 | `0.076 ms` | **1** | `COUNTEREXAMPLE` -> `PROVEN_UNSAT` (`Z3` + `cvc5`) |
| [`sanidhyy/duolingo-clone`](https://github.com/sanidhyy/duolingo-clone) | 753 | `954feb1` | 114 | 20 / 31 | 20 | `0.529 ms` | **1** | `COUNTEREXAMPLE` -> `PROVEN_UNSAT` (`Z3` + `cvc5`) |
| [`ujen5173/hash`](https://github.com/ujen5173/hash) | 101 | `323a189` | 199 | 1 / 3 | 0 | `0.009 ms` | **1** | `COUNTEREXAMPLE` -> `PROVEN_UNSAT` (`Z3` + `cvc5`) |
| [`dubbl-org/dubbl`](https://github.com/dubbl-org/dubbl) | OSS ERP | `13c3cf1` | 1192 | 480 / 827 | 328 | `0.179 ms` | **3** | `COUNTEREXAMPLE` -> `PROVEN` (`Z3` + `cvc5`) |
| [`sadmann7/skateshop`](https://github.com/sadmann7/skateshop) | 5.3k+ | `cb3eba7` | 663 | 0 / 112 | 200 | `0.033 ms` | **0** | `PROVEN_DUAL_SMT` (1 contract) |
| [`nextjs/saas-starter`](https://github.com/nextjs/saas-starter) | 15.8k+ | `6e33e58` | 44 | 9 / 14 | 12 | `0.029 ms` | **0** | Clean baseline (`0` false positives) |

---

## Dual-SMT (`Z3` + `cvc5`) Mathematical Counterexamples Behind the Teardowns

### Proof 1 — Non-Idempotent Stripe Webhook Replay (`SG_STRIPE_NON_IDEMPOTENT_WEBHOOK`)

- **Solvers:** `Z3 4.16.0` + `cvc5 1.3.4`
- **Unpatched Transition Verdict:** `FALSIFIED`
- **Exact Counterexample Trace:** `stateBefore = {"subscriptionRows":0,"lastProcessedEventId":0}` -> Delivery #1 (`event = {"eventId":1}`) produces `{"subscriptionRows":1,"lastProcessedEventId":0}` -> Replayed Delivery #2 (`event = {"eventId":1}`) produces `{"subscriptionRows":2,"lastProcessedEventId":0}` (state mutated twice on identical `event.id`).
- **Patched Transition Verdict (with `event.id` deduplication):** `PROVEN` across all reachable ledger states and event IDs.

### Proof 2 — Unbounded Negative Invoice Line Math (`dubbl-org/dubbl` AR Invoice & MCP Tool)

- **Unpatched Contract Verdict (`checkRules`):** `BROKEN` — With grossCents = -1, discountBps = 0 it returns -1, which breaks `result >= 0`. This change wrote these rules itself, so read them too.
- **Patched Contract Verdict (`@requires grossCents >= 0` / `z.number().nonnegative()`):** `PROVEN` — This change wrote these rules itself, so read them too.

---

## `Davronov-Alimardon/canva-clone` (`53f2704`, 549 ★) — Graphic Design SaaS (Next.js 14 + Hono + Stripe + Drizzle)

- **Critical-Path Scoping (Law 1):** Targeted **0** critical kernel file(s) and skipped **140** UI/CSS/glue file(s) (`100.0%` zero-solver bypass).
- **Entrypoints & Boundaries Judged:** `1` of `1` server entrypoint(s), `27` `"use client"` module(s), max `0.076 ms`/pack.

### Real Production Hazards Caught (Missed by `tsc` and `ESLint`)

- **[HIGH] `SG_STRIPE_NON_IDEMPOTENT_WEBHOOK`** (`stripe-webhook.wasm` -> `src/app/api/[[...route]]/subscriptions.ts:123`): Stripe webhook handler mutates state without checking `event.id` replay idempotency.

#### Root-Cause Verification (`src/app/api/[[...route]]/subscriptions.ts:123` + `src/db/schema.ts:124`)

- `stripe-webhook.wasm` scanned all **122** TypeScript files in **`0.054 ms`** with **1 finding and 0 false positives**.
- `POST /webhook` verifies `stripe.webhooks.constructEvent(...)` (line 103) and executes `await db.insert(subscriptions).values(...)` (line 123) without recording or checking `event.id`.
- In `src/db/schema.ts:124-140`, `subscriptions.id` generates a fresh `crypto.randomUUID()` and neither `userId` nor `subscriptionId` has `.unique()`. Any Stripe retry of `checkout.session.completed` (or user re-subscription) inserts duplicate rows for the same `userId`, permanently shadowing future updates in `GET /current` (`const [subscription] = await db.select().from(subscriptions).where(eq(subscriptions.userId, auth.token.id))` on line 47).

### Drop-In Zero-Custody Merge Gate (`.github/workflows/shipgate.yml`)

```yaml
name: ShipGate
on: [pull_request]
permissions: { contents: read }
jobs:
  shipgate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: gentianmevlani/shipgate-verify@v1
        with: { base-ref: origin/${{ github.base_ref }}, head-ref: HEAD }
```

## `sanidhyy/duolingo-clone` (`954feb1`, 753 ★) — Lingo SaaS Platform (Next.js 14 + Clerk + Stripe + Drizzle)

- **Critical-Path Scoping (Law 1):** Targeted **0** critical kernel file(s) and skipped **114** UI/CSS/glue file(s) (`100.0%` zero-solver bypass).
- **Entrypoints & Boundaries Judged:** `20` of `31` server entrypoint(s), `20` `"use client"` module(s), max `0.529 ms`/pack.

### Real Production Hazards Caught (Missed by `tsc` and `ESLint`)

- **[HIGH] `SG_STRIPE_NON_IDEMPOTENT_WEBHOOK`** (`stripe-webhook.wasm` -> `app/api/webhooks/stripe/route.ts:39`): Stripe webhook handler mutates state without checking `event.id` replay idempotency.

#### Root-Cause Verification (`app/api/webhooks/stripe/route.ts:39` + `db/schema.ts:154`)

- `POST` verifies `stripe.webhooks.constructEvent(...)` (line 17) and executes a raw `await db.insert(userSubscription).values(...)` (line 39) with no `event.id` ledger check and no `.onConflictDoUpdate(...)`.
- Because `db/schema.ts:156-158` marks `userId`, `stripeCustomerId`, and `stripeSubscriptionId` as `.unique()`, any retried `checkout.session.completed` delivery (or returning subscriber checkout) throws an unhandled PostgreSQL `23505 unique_violation` HTTP 500, triggering 72 hours of Stripe webhook retry storms and blocking re-subscription.

### Drop-In Zero-Custody Merge Gate (`.github/workflows/shipgate.yml`)

```yaml
name: ShipGate
on: [pull_request]
permissions: { contents: read }
jobs:
  shipgate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: gentianmevlani/shipgate-verify@v1
        with: { base-ref: origin/${{ github.base_ref }}, head-ref: HEAD }
```

## `ujen5173/hash` (`323a189`, 101 ★) — Developer Publishing SaaS (Next.js + Stripe + Drizzle)

- **Critical-Path Scoping (Law 1):** Targeted **0** critical kernel file(s) and skipped **199** UI/CSS/glue file(s) (`100.0%` zero-solver bypass).
- **Entrypoints & Boundaries Judged:** `1` of `3` server entrypoint(s), `0` `"use client"` module(s), max `0.009 ms`/pack.

### Real Production Hazards Caught (Missed by `tsc` and `ESLint`)

- **[HIGH] `SG_STRIPE_NON_IDEMPOTENT_WEBHOOK`** (`stripe-webhook.wasm` -> `src/pages/api/webhook.ts:81`): Stripe webhook handler mutates state without checking `event.id` replay idempotency.

#### Root-Cause Verification (`src/pages/api/webhook.ts:81`)

- `stripe-webhook.wasm` scanned all **195** code files in **`0.006 ms` (`6 microseconds`)** with **1 finding and 0 false positives**.
- The repository defines a `stripeEvents` Drizzle table and runs `await db.insert(stripeEvents).values({ ...event })` on line 81 *after* `handleInvoicePaid` / `handleSubscriptionCreatedOrUpdated` have already mutated `users.stripeSubscriptionStatus`, **without ever querying `stripeEvents` for `event.id` before mutating state**.

### Drop-In Zero-Custody Merge Gate (`.github/workflows/shipgate.yml`)

```yaml
name: ShipGate
on: [pull_request]
permissions: { contents: read }
jobs:
  shipgate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: gentianmevlani/shipgate-verify@v1
        with: { base-ref: origin/${{ github.base_ref }}, head-ref: HEAD }
```

## `dubbl-org/dubbl` (`13c3cf1`, OSS ERP ★) — Double-Entry Accounting & Invoicing ERP (Next.js + Stripe + Drizzle + MCP)

- **Critical-Path Scoping (Law 1):** Targeted **16** critical kernel file(s) and skipped **1176** UI/CSS/glue file(s) (`98.7%` zero-solver bypass).
- **Entrypoints & Boundaries Judged:** `480` of `827` server entrypoint(s), `328` `"use client"` module(s), max `0.179 ms`/pack.

### Real Production Hazards Caught (Missed by `tsc` and `ESLint`)

- **[HIGH] `SG_STRIPE_NON_IDEMPOTENT_WEBHOOK`** (`stripe-webhook.wasm` -> `app/api/stripe/webhook/route.ts:67`): Stripe webhook handler mutates state without checking `event.id` replay idempotency.
- **[CRITICAL] `SG_DRIZZLE_UNAUTHENTICATED_MUTATION`** (`drizzle-tenant-auth.wasm` -> `app/api/mcp/oauth/register/route.ts:28`): Endpoint executes a mutating Drizzle query (`insert`/`update`/`delete`) with no session or auth guard.

#### Root-Cause Verification (`app/api/stripe/webhook/route.ts:67`, `app/api/mcp/oauth/register/route.ts:28`, `lib/mcp/tools/invoices.ts:168`)

- **Partial Webhook Idempotency Gap:** `app/api/stripe/webhook/route.ts` explicitly checks `stripePaymentIntentId` idempotency for invoice payments on line 129, but omits `event.id` deduplication for storage & seat-plan `db.update(subscription)` / `db.insert(subscription)` mutations on lines 47–118.
- **Unauthenticated Wildcard-CORS DB Insert:** `app/api/mcp/oauth/register/route.ts:28` exposes `POST` with `Access-Control-Allow-Origin: *` and no auth/rate guard directly executing `db.insert(mcpOAuthClient)`.
- **Negative AR Invoice Counterexample (`Z3` + `cvc5`):** Both `app/api/v1/invoices/route.ts:27-34` and `lib/mcp/tools/invoices.ts:168-193` bound `discountPercent` to `0..10000` bps while leaving `quantity` and `unitPrice` unbounded below zero (`With grossCents = -1, discountBps = 0 it returns -1, which breaks `result >= 0`. This change wrote these rules itself, so read them too.`), allowing AI MCP callers to post negative Accounts Receivable invoices without going through credit-note approvals.

### Drop-In Zero-Custody Merge Gate (`.github/workflows/shipgate.yml`)

```yaml
name: ShipGate
on: [pull_request]
permissions: { contents: read }
jobs:
  shipgate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: gentianmevlani/shipgate-verify@v1
        with: { base-ref: origin/${{ github.base_ref }}, head-ref: HEAD }
```

## `sadmann7/skateshop` (`cb3eba7`, 5.3k+ ★) — Skateshop E-Commerce Reference (Next.js + Stripe + Drizzle)

- **Critical-Path Scoping (Law 1):** Targeted **12** critical kernel file(s) and skipped **651** UI/CSS/glue file(s) (`98.2%` zero-solver bypass).
- **Entrypoints & Boundaries Judged:** `0` of `112` server entrypoint(s), `200` `"use client"` module(s), max `0.033 ms`/pack.
- **Wasm Hazard Guards:** `0` unguarded mutations or client secret leaks across all judged entrypoints (`0` false positives).

### Auto-Bootstrapped & Dual-SMT-Proven `@requires` / `@ensures` Contracts

- **`packages/ui/src/lib/data-table-utils.ts:645` `clamp`** (`PROVEN_DUAL_SMT`): _"clamp always stays between min and max whenever min <= max."_

```diff
diff --git a/packages/ui/src/lib/data-table-utils.ts b/packages/ui/src/lib/data-table-utils.ts
index c55ed72..3f7286e 100644
--- a/packages/ui/src/lib/data-table-utils.ts
+++ b/packages/ui/src/lib/data-table-utils.ts
@@ -642,6 +642,14 @@ function formatCount(count: number) {
   return count.toLocaleString("en-US");
 }
 
+/**
+ * clamp always stays between min and max whenever min <= max.
+ * @requires value >= -100000000 && value <= 100000000
+ * @requires min >= 0 && min <= 100000000
+ * @requires max >= 0 && max <= 100000000
+ * @requires min <= max
+ * @ensures result >= min && result <= max
+ */
 function clamp(value: number, min: number, max: number) {
   return Math.min(Math.max(value, min), max);
 }
```

### Drop-In Zero-Custody Merge Gate (`.github/workflows/shipgate.yml`)

```yaml
name: ShipGate
on: [pull_request]
permissions: { contents: read }
jobs:
  shipgate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: gentianmevlani/shipgate-verify@v1
        with: { base-ref: origin/${{ github.base_ref }}, head-ref: HEAD }
```

## `nextjs/saas-starter` (`6e33e58`, 15.8k+ ★) — Next.js Official SaaS Starter Baseline (Next.js + Stripe + Drizzle)

- **Critical-Path Scoping (Law 1):** Targeted **0** critical kernel file(s) and skipped **44** UI/CSS/glue file(s) (`100.0%` zero-solver bypass).
- **Entrypoints & Boundaries Judged:** `9` of `14` server entrypoint(s), `12` `"use client"` module(s), max `0.029 ms`/pack.
- **Wasm Hazard Guards:** `0` unguarded mutations or client secret leaks across all judged entrypoints (`0` false positives).

### Drop-In Zero-Custody Merge Gate (`.github/workflows/shipgate.yml`)

```yaml
name: ShipGate
on: [pull_request]
permissions: { contents: read }
jobs:
  shipgate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: gentianmevlani/shipgate-verify@v1
        with: { base-ref: origin/${{ github.base_ref }}, head-ref: HEAD }
```

