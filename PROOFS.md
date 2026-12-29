# ShipGate v1.1.0 — Live Proof Audits Across 5 External Next.js + Stripe + Drizzle Repositories

Generated on `2026-12-29T07:07:35.725Z` using `@ship-gate/verify@1.1.0` (per-entrypoint AST + 0-import Ed25519-signed `.shipgate/packs/*.wasm` hazard guards and Dual-SMT **Z3 4.16.0** + **cvc5 1.3.4**).

## Summary Matrix

| Repository | Commit | Files | Glue Skipped | Endpoints Judged | Client Files Judged | Wasm Max | True Hazards | Dual-SMT Rules |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [`nextjs/saas-starter`](https://github.com/nextjs/saas-starter) | `6e33e58` | 44 | 44 (100.0%) | 9 | 12 | `0.067 ms` | **0** | **0** |
| [`vercel/nextjs-subscription-payments`](https://github.com/vercel/nextjs-subscription-payments) | `bdd0813` | 63 | 63 (100.0%) | 0 | 14 | `0.038 ms` | **0** | **0** |
| [`sadmann7/skateshop`](https://github.com/sadmann7/skateshop) | `cb3eba7` | 663 | 651 (98.2%) | 0 | 200 | `0.046 ms` | **0** | **1** |
| [`mickasmt/next-saas-stripe-starter`](https://github.com/mickasmt/next-saas-stripe-starter) | `c6df229` | 172 | 172 (100.0%) | 0 | 42 | `0.01 ms` | **0** | **0** |
| [`shadcn-ui/taxonomy`](https://github.com/shadcn-ui/taxonomy) | `298a885` | 136 | 135 (99.3%) | 0 | 42 | `0.018 ms` | **0** | **0** |

---

## `nextjs/saas-starter` (`6e33e58`) — Next.js Official SaaS Starter (Next.js + Stripe + Drizzle)

- **Critical-Path Scoping (Law 1):** Targeted **0** critical kernel file(s) and skipped **44** UI/CSS/glue file(s) (`100.0%` zero-solver bypass).
- **Entrypoints & Boundaries Judged:** `9` server route/action entrypoint(s), `12` `"use client"` module(s), max `0.067 ms`/pack.
- **Wasm Hazard Guards:** `0` unguarded mutations or client secret leaks across all judged entrypoints (zero false positives on Supabase, sign-in/sign-up flows, or non-endpoint DB helpers).

### Zero-Custody Merge Gate Workflow (`.github/workflows/shipgate.yml`)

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

## `vercel/nextjs-subscription-payments` (`bdd0813`) — Vercel Subscription Payments (Next.js + Stripe)

- **Critical-Path Scoping (Law 1):** Targeted **0** critical kernel file(s) and skipped **63** UI/CSS/glue file(s) (`100.0%` zero-solver bypass).
- **Entrypoints & Boundaries Judged:** `0` server route/action entrypoint(s), `14` `"use client"` module(s), max `0.038 ms`/pack.
- **Wasm Hazard Guards:** `0` unguarded mutations or client secret leaks across all judged entrypoints (zero false positives on Supabase, sign-in/sign-up flows, or non-endpoint DB helpers).

### Zero-Custody Merge Gate Workflow (`.github/workflows/shipgate.yml`)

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

## `sadmann7/skateshop` (`cb3eba7`) — Skateshop E-Commerce (Next.js + Stripe + Drizzle ORM)

- **Critical-Path Scoping (Law 1):** Targeted **12** critical kernel file(s) and skipped **651** UI/CSS/glue file(s) (`98.2%` zero-solver bypass).
- **Entrypoints & Boundaries Judged:** `0` server route/action entrypoint(s), `200` `"use client"` module(s), max `0.046 ms`/pack.
- **Wasm Hazard Guards:** `0` unguarded mutations or client secret leaks across all judged entrypoints (zero false positives on Supabase, sign-in/sign-up flows, or non-endpoint DB helpers).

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

### Zero-Custody Merge Gate Workflow (`.github/workflows/shipgate.yml`)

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

## `mickasmt/next-saas-stripe-starter` (`c6df229`) — Next SaaS Stripe Starter (Next.js App Router + Stripe)

- **Critical-Path Scoping (Law 1):** Targeted **0** critical kernel file(s) and skipped **172** UI/CSS/glue file(s) (`100.0%` zero-solver bypass).
- **Entrypoints & Boundaries Judged:** `0` server route/action entrypoint(s), `42` `"use client"` module(s), max `0.01 ms`/pack.
- **Wasm Hazard Guards:** `0` unguarded mutations or client secret leaks across all judged entrypoints (zero false positives on Supabase, sign-in/sign-up flows, or non-endpoint DB helpers).

### Zero-Custody Merge Gate Workflow (`.github/workflows/shipgate.yml`)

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

## `shadcn-ui/taxonomy` (`298a885`) — Taxonomy SaaS App (Next.js App Router + Stripe Webhooks)

- **Critical-Path Scoping (Law 1):** Targeted **1** critical kernel file(s) and skipped **135** UI/CSS/glue file(s) (`99.3%` zero-solver bypass).
- **Entrypoints & Boundaries Judged:** `0` server route/action entrypoint(s), `42` `"use client"` module(s), max `0.018 ms`/pack.
- **Wasm Hazard Guards:** `0` unguarded mutations or client secret leaks across all judged entrypoints (zero false positives on Supabase, sign-in/sign-up flows, or non-endpoint DB helpers).

### Zero-Custody Merge Gate Workflow (`.github/workflows/shipgate.yml`)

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

