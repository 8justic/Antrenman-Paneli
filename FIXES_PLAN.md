# Fixes Plan - GitHub Release Preparation

## 1. Privacy & Cleanup
- [ ] Remove personal data from docs/test-results/
- [ ] Anonymize names/IDs in docs/superpowers/ design docs
- [ ] Fix local paths in: scripts/move-old-versions.mjs, scripts/maintenance/verify-path.cjs, tests/ui-e2e/harness.mjs
- [ ] Fix authIndex.test.js: use os.tmpdir() instead of /tmp
- [ ] Add test results to .gitignore

## 2. Build/Shareable HTML
- [ ] Fix vendor chunk consolidation for single-file shareable HTML

## 3. UI/UX Bugs
- [ ] WeeklySummaryDialog: pass rangeDays prop, fix live rangeError validation
- [ ] Mobile calendar: fix horizontal overflow at 390px

## 4. Documentation
- [ ] Fix README.md Node version (say 18+ but package.json wants 20+)
- [ ] Add MIT LICENSE file
