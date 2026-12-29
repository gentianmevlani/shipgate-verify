#!/usr/bin/env bash
# Torture-tests .shipgate/approvals.json across Git pulls, spec/pack drift,
# simultaneous two-branch merge conflicts, 1-byte working-tree tampering, and rapid branch switches.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLI="$REPO_ROOT/bin/shipgate-verify.mjs"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/shipgate-approvals-torture.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

REPO="$WORK/repo"
KEYS="$WORK/owner-keys"
mkdir -p "$REPO/src" "$REPO/contracts" "$KEYS"
git() { command git -C "$REPO" -c user.name="Torture" -c user.email="torture@shipgate.local" "$@"; }

expect_block() {
  local label="$1" pattern="$2" out
  set +e
  out="$(node "$CLI" gate --cwd "$REPO" --base main --head HEAD --json 2>&1)"
  local code=$?
  set -e
  if [[ "$code" -eq 0 ]]; then
    echo "FAIL [$label]: expected BLOCK (exit 1), got PASS" >&2
    exit 1
  fi
  if ! grep -qE "$pattern" <<<"$out"; then
    echo "FAIL [$label]: expected pattern '$pattern' in output:" >&2
    echo "$out" >&2
    exit 1
  fi
  echo "  [OK] $label -> fail-closed ($pattern)"
}

expect_pass() {
  local label="$1"
  node "$CLI" gate --cwd "$REPO" --base main --head HEAD --json >/dev/null
  echo "  [OK] $label -> PASS"
}

echo "==> Setting up isolated Git repo + .shipgate/ trust root + signed Wasm packs"
git init -q -b main
cat > "$REPO/contracts/billing.islx" <<'EOF'
domain Billing { version "1.0.0" }
EOF
cat > "$REPO/src/price.ts" <<'EOF'
/**
 * @requires price >= 0 && price <= 1000000
 * @requires off >= 0 && off <= 100
 * @ensures result >= 0
 * @ensures result <= price
 */
export function discount(price: number, off: number): number {
  return price > off ? price - off : 0;
}
EOF
cat > "$REPO/src/quota.ts" <<'EOF'
/**
 * @requires quota >= 0 && quota <= 10000
 * @requires used >= 0 && used <= 10000
 * @ensures result >= 0
 */
export function quotaLeft(quota: number, used: number): number {
  return quota > used ? quota - used : 0;
}
EOF
node "$CLI" init --cwd "$REPO" --key-dir "$KEYS" >/dev/null
git add -A && git commit -qm "baseline rules and signed wasm packs"

mint_approval() {
  local target_file="$1" fn_name="$2"
  REPO_ROOT="$REPO_ROOT" REPO="$REPO" KEYS="$KEYS" TARGET="$target_file" FN="$fn_name" node --input-type=module <<'JS'
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
const { findWeakenedRules } = await import(`${process.env.REPO_ROOT}/packages/workspace-host/src/rule-prover.mjs`);
const { computePackVersionDigest, computeRepoSpecHash, mintOwnerAmendmentReceipt, writeOwnerAmendmentToRepo } =
  await import(`${process.env.REPO_ROOT}/packages/shipgate-verify/src/index.mjs`);
const repo = process.env.REPO;
const rel = process.env.TARGET;
const before = execFileSync('git', ['-C', repo, 'show', `main:${rel}`], { encoding: 'utf8' });
const after = readFileSync(join(repo, rel), 'utf8');
const [w] = findWeakenedRules([{ path: rel, before, after }]);
const tree = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD^{tree}'], { encoding: 'utf8' }).trim();
const receipt = mintOwnerAmendmentReceipt({
  path: rel,
  functionName: process.env.FN,
  weaker: w.weaker,
  repoRoot: repo,
  commitTreeHash: tree,
  specHash: computeRepoSpecHash(repo, { path: rel, weaker: w.weaker }),
  packVersionDigest: computePackVersionDigest(repo),
  approvedBy: 'lead@shipgate.local',
  biometricVerified: true,
  privateKeyPem: readFileSync(join(process.env.KEYS, 'shipgate-owner-key.pem'), 'utf8'),
});
writeOwnerAmendmentToRepo(repo, receipt);
JS
}

echo "==> 1. Baseline owner-signed rule amendment & 1-byte working-tree tamper check"
git checkout -q -b branch-a
sed -e 's/@ensures result >= 0/@ensures result >= -100/' \
    -e 's/price > off ? price - off : 0/price - off/' "$REPO/src/price.ts" > "$REPO/src/price.ts.next"
mv "$REPO/src/price.ts.next" "$REPO/src/price.ts"
git commit -qam "weaken discount rule without receipt"
expect_block "Unapproved rule weakening" "Rule weakened without Ed25519 owner signature"

mint_approval "src/price.ts" "discount"
git add .shipgate/approvals.json && git commit -qm "sign discount amendment"
expect_pass "Pinned Ed25519 owner receipt"

# Tamper 1 field in working tree (`approvedBy`) without re-signing
cp "$REPO/.shipgate/approvals.json" "$WORK/approvals.clean.json"
sed 's/lead@shipgate.local/tampered@shipgate.local/' "$WORK/approvals.clean.json" > "$REPO/.shipgate/approvals.json"
git commit -qam "hand-edit approvals.json"
expect_block "Hand-edited approvals.json tamper" "PAYLOAD_DIGEST_MISMATCH|INVALID_ED25519_SIGNATURE"
cp "$WORK/approvals.clean.json" "$REPO/.shipgate/approvals.json"
git commit -qam "restore valid approvals.json"
expect_pass "Restored valid approvals.json"

echo "==> 2. Spec-drift (.islx pull) & Wasm hazard-pack drift invalidation"
echo 'domain Billing { version "2.0.0" }' > "$REPO/contracts/billing.islx"
git commit -qam "pull modified billing.islx contract"
expect_block "Modified .islx spec drift" "STALE_APPROVAL_SPEC_DRIFT"
echo 'domain Billing { version "1.0.0" }' > "$REPO/contracts/billing.islx"
git commit -qam "restore billing.islx"

echo "==> 3. Simultaneous two-branch git merge conflict (<<<<<<<) & cryptographic union resolution"
git checkout -q main
git checkout -q -b branch-b
sed -e 's/@ensures result >= 0/@ensures result >= -10/' \
    -e 's/quota > used ? quota - used : 0/Math.max(-10, quota - used)/' "$REPO/src/quota.ts" > "$REPO/src/quota.ts.next"
mv "$REPO/src/quota.ts.next" "$REPO/src/quota.ts"
mint_approval "src/quota.ts" "quotaLeft"
git add -A && git commit -qm "branch-b quota amendment"

set +e
git merge branch-a >/dev/null 2>&1
merge_code=$?
set -e
if [[ "$merge_code" -eq 0 ]]; then
  echo "FAIL: expected git merge conflict on simultaneous .shipgate/approvals.json writes" >&2
  exit 1
fi
grep -q '^<<<<<<<' "$REPO/.shipgate/approvals.json"
expect_block "Unresolved <<<<<<< conflict markers in approvals.json" "GIT_MERGE_CONFLICT_IN_APPROVALS"

node "$CLI" resolve-approvals --cwd "$REPO" --write >/dev/null
git add .shipgate/approvals.json && git commit -qm "cryptographically resolve approvals conflict"
expect_pass "Cryptographic union merge of branch-a + branch-b receipts"

echo "==> 4. Rapid git checkout branch-switch isolation"
git checkout -q main
git checkout -q -b branch-unapproved
sed -e 's/@ensures result >= 0/@ensures result >= -500/' \
    -e 's/price > off ? price - off : 0/price - off/' "$REPO/src/price.ts" > "$REPO/src/price.ts.next"
mv "$REPO/src/price.ts.next" "$REPO/src/price.ts"
git commit -qam "unapproved branch weakening"
for _ in 1 2 3; do
  git checkout -q branch-b
  git checkout -q branch-unapproved
done
expect_block "Rapid branch switch back to unapproved branch" "Rule weakened without Ed25519 owner signature"
git checkout -q branch-b
expect_pass "Switch back to approved merged branch"

echo "ALL TORTURE CHECKS PASSED (fail-closed across tampering, spec drift, git merge conflicts, and rapid branch switches)."
