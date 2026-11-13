# Harness Markdown Studio Implementation Plan

> **For Codex:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build and verify a DeepSeek Harness `0.2.2-rc.2` bundle that opens a native right-sidebar Markdown editor on model request, supports source and editable WYSIWYG modes, and delegates all final file I/O to Harness's existing file tools.

**Architecture:** One installable package contributes a Host draft service, one `markdown_studio` agent tool, a Typert Remote contract, and a browser client registered in the official right-sidebar slot. The Host is the revision authority and atomically persists only an internal recovery draft. The Client polls a bounded snapshot, opens the sidebar when `openRequestId` changes, and sends edits guarded by `documentId` and `revision`.

**Tech Stack:** TypeScript, React 18, CodeMirror 6, Milkdown/ProseMirror, Vitest, Testing Library, esbuild, Harness Cordis/Typert/tools/sidebar APIs pinned to `0.2.2-rc.2`.

---

### Task 1: Scaffold the exact-version bundle

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `packages/markdown-studio/package.json`
- Create: `packages/markdown-studio/cordis.patch.yml`
- Create: `packages/markdown-studio/tsconfig.json`
- Create: `packages/markdown-studio/vitest.config.ts`
- Create: `packages/markdown-studio/scripts/build.mjs`
- Test: `packages/markdown-studio/tests/package-contract.spec.ts`

**Step 1: Write the failing package-contract test**

Assert literal behavior: package name is `@wall/dsh-markdown-studio`; version and `engines.dsh` are exactly `0.2.2-rc.2`; bundle patch exists; all `@deepseek-ai/dsh-*` runtime peers are exact `0.2.2-rc.2`; no `0.2.1-alpha.2` text exists; the bundle patch inserts only `markdown-studio`.

**Step 2: Run the test to verify RED**

Run: `pnpm test -- package-contract.spec.ts`  
Expected: FAIL because manifests do not exist.

**Step 3: Add the minimal workspace and manifests**

Use only exact Harness peers. Put editor libraries in ordinary dependencies so the client build bundles them. Declare `dsh.bundle.patch`, `dsh.client.inject`, and platform `web`. Do not declare any file-picker dependency.

**Step 4: Run the test to verify GREEN**

Run: `pnpm install --frozen-lockfile=false && pnpm test -- package-contract.spec.ts`  
Expected: PASS.

**Step 5: Commit**

`git commit -m "build: scaffold exact-version harness bundle"`

### Task 2: Implement guarded draft state and recovery persistence

**Files:**
- Create: `packages/markdown-studio/src/contracts.ts`
- Create: `packages/markdown-studio/src/draft-state.ts`
- Create: `packages/markdown-studio/src/persistence.ts`
- Test: `packages/markdown-studio/tests/draft-state.spec.ts`
- Test: `packages/markdown-studio/tests/persistence.spec.ts`

**Step 1: Write failing state tests**

Cover: new/open creates a new `documentId`; an update with the active id changes content and increments revision; a stale document id is refused; `markSaved(expectedRevision)` clears dirty only for the unchanged revision; a concurrent edit keeps dirty; content over the configured UTF-8 byte cap is refused.

**Step 2: Run to verify RED**

Run: `pnpm test -- draft-state.spec.ts`  
Expected: FAIL because state implementation is missing.

**Step 3: Implement minimal `DraftState`**

Keep all mutations synchronous and deterministic. Return structured accepted/refused results instead of throwing for stale client writes.

**Step 4: Run state tests to verify GREEN**

Run: `pnpm test -- draft-state.spec.ts`  
Expected: PASS.

**Step 5: Write failing persistence tests**

Use a real temporary directory. Cover atomic save/load round-trip, missing file fallback, malformed JSON fallback with diagnostic, oversized persisted content fallback, and a failed write that leaves the last valid file readable.

**Step 6: Run to verify RED**

Run: `pnpm test -- persistence.spec.ts`  
Expected: FAIL because persistence implementation is missing.

**Step 7: Implement recovery persistence**

Use `@deepseek-ai/dsh-atomic-write`. Validate every loaded field. Persist only document state; do not persist open requests or errors. Never throw from startup load: return an empty draft plus diagnostic.

**Step 8: Run to verify GREEN**

Run: `pnpm test -- draft-state.spec.ts persistence.spec.ts`  
Expected: PASS.

**Step 9: Commit**

`git commit -m "feat: add guarded draft persistence"`

### Task 3: Add the model tool without direct user-file access

**Files:**
- Create: `packages/markdown-studio/src/tool.ts`
- Test: `packages/markdown-studio/tests/tool.spec.ts`

**Step 1: Write failing tool tests**

Exercise the real action dispatcher. Cover `show`, `new`, `open`, `prepare_save`, `mark_saved`, and `status`; reject missing `content` for open, blank file paths when supplied, stale saved revisions, and unknown actions. Assert that no action calls Node file APIs.

**Step 2: Run to verify RED**

Run: `pnpm test -- tool.spec.ts`  
Expected: FAIL because the tool does not exist.

**Step 3: Implement the tool definition**

Register one `markdown_studio` tool through `defineTool`. Its description must state the required model sequence: existing `read` then `open`; `prepare_save` then existing `write`; successful write then `mark_saved`. Output full content only for `prepare_save`; ordinary status output reports metadata.

**Step 4: Run to verify GREEN**

Run: `pnpm test -- tool.spec.ts`  
Expected: PASS.

**Step 5: Commit**

`git commit -m "feat: add model-controlled writing workflow"`

### Task 4: Add Host service and Typert Remote contract

**Files:**
- Create: `packages/markdown-studio/src/index.ts`
- Create: `packages/markdown-studio/src/remote-contract.ts`
- Create: `packages/markdown-studio/src/typert-host.ts`
- Create: `packages/markdown-studio/src/remote-client.ts`
- Test: `packages/markdown-studio/tests/remote-contract.spec.ts`
- Test: `packages/markdown-studio/tests/host-service.spec.ts`

**Step 1: Write failing contract tests**

Validate the Remote descriptors for `markdownStudio/snapshot` and `markdownStudio/update`; decode literal valid payloads; reject oversized content, negative revisions, missing ids, and extra properties.

**Step 2: Run to verify RED**

Run: `pnpm test -- remote-contract.spec.ts host-service.spec.ts`  
Expected: FAIL because Remote artifacts and service are missing.

**Step 3: Implement minimal Host service**

Extend `TypertRemoteService`, inject `typert` and `tools`, load recovery state without throwing, expose decorated snapshot/update methods, register the tool as a scoped effect, and flush accepted edits atomically before acknowledging them.

**Step 4: Run to verify GREEN**

Run: `pnpm test -- remote-contract.spec.ts host-service.spec.ts`  
Expected: PASS.

**Step 5: Commit**

`git commit -m "feat: expose markdown studio host service"`

### Task 5: Implement client controller and sidebar opening

**Files:**
- Create: `packages/markdown-studio/src/client/controller.ts`
- Create: `packages/markdown-studio/src/client/index.tsx`
- Create: `packages/markdown-studio/src/client/ErrorBoundary.tsx`
- Test: `packages/markdown-studio/tests/client-controller.spec.ts`
- Test: `packages/markdown-studio/tests/client-apply.spec.tsx`

**Step 1: Write failing controller tests**

Use a complete fake Remote namespace. Cover bounded polling, opening exactly once per new `openRequestId`, update serialization, stale update recovery, abort cleanup, Remote failure backoff, and no unhandled rejection.

**Step 2: Run to verify RED**

Run: `pnpm test -- client-controller.spec.ts client-apply.spec.tsx`  
Expected: FAIL because client code is missing.

**Step 3: Implement controller and registration**

Mount the plugin Remote descriptor, register kind `markdown-studio` with the official tab registry, register the keyed `sidebar.right.pane.tab` body, and start one lightweight controller per client root. Use `keepMounted: true`; use Error Boundary around only the plugin body.

**Step 4: Run to verify GREEN**

Run: `pnpm test -- client-controller.spec.ts client-apply.spec.tsx`  
Expected: PASS.

**Step 5: Commit**

`git commit -m "feat: register model-opened sidebar tab"`

### Task 6: Add the Markdown source editor

**Files:**
- Create: `packages/markdown-studio/src/client/MarkdownStudioTab.tsx`
- Create: `packages/markdown-studio/src/client/SourceEditor.tsx`
- Create: `packages/markdown-studio/src/client/styles.ts`
- Test: `packages/markdown-studio/tests/source-editor.spec.tsx`
- Test: `packages/markdown-studio/tests/tab-shell.spec.tsx`

**Step 1: Write failing UI behavior tests**

Cover initial content rendering, typing updates controller content, source button selection, dirty/path status, Remote error banner, and accessibility names. Test behavior, not CSS source text.

**Step 2: Run to verify RED**

Run: `pnpm test -- source-editor.spec.tsx tab-shell.spec.tsx`  
Expected: FAIL because editor components are missing.

**Step 3: Implement CodeMirror and shell**

Lazy-load CodeMirror only after source mode is shown. Use Markdown extension and Harness theme tokens. Toolbar contains only mode controls and status; no file or save buttons.

**Step 4: Run to verify GREEN**

Run: `pnpm test -- source-editor.spec.tsx tab-shell.spec.tsx`  
Expected: PASS.

**Step 5: Commit**

`git commit -m "feat: add markdown source editing mode"`

### Task 7: Add editable WYSIWYG mode

**Files:**
- Create: `packages/markdown-studio/src/client/WysiwygEditor.tsx`
- Test: `packages/markdown-studio/tests/wysiwyg-editor.spec.tsx`
- Test: `packages/markdown-studio/tests/mode-roundtrip.spec.tsx`

**Step 1: Write failing WYSIWYG tests**

Cover Markdown-to-editor load, editing a paragraph emits Markdown, source-to-WYSIWYG-to-source round trip for headings/lists/quotes/code/link, mode switching preserves unsaved content, and editor creation failure is caught by Error Boundary.

**Step 2: Run to verify RED**

Run: `pnpm test -- wysiwyg-editor.spec.tsx mode-roundtrip.spec.tsx`  
Expected: FAIL because WYSIWYG component is missing.

**Step 3: Implement Milkdown editor**

Lazy-load Milkdown/ProseMirror on first WYSIWYG selection. Use CommonMark preset, listener updates, and a transaction guard so programmatic replacement does not loop back. Destroy the editor on unmount.

**Step 4: Run to verify GREEN**

Run: `pnpm test -- wysiwyg-editor.spec.tsx mode-roundtrip.spec.tsx`  
Expected: PASS.

**Step 5: Commit**

`git commit -m "feat: add editable wysiwyg mode"`

### Task 8: Build, package, and run mutation-oriented verification

**Files:**
- Modify: `packages/markdown-studio/scripts/build.mjs`
- Create: `packages/markdown-studio/tests/build-artifacts.spec.ts`
- Create: `packages/markdown-studio/README.md`
- Create: `packages/markdown-studio/CHANGELOG.md`

**Step 1: Write failing build-artifact test**

Run the build and assert behavior: Node can import `lib/index.js`; client artifact calls `window.__ModuleLoader__.load` with the exact package id in a VM harness; client factory returns `apply` and `inject`; `lib/typert.host.js`, `lib/typert.remote-client.js`, and `cordis.patch.yml` are packed; no alpha runtime string appears.

**Step 2: Run to verify RED**

Run: `pnpm test -- build-artifacts.spec.ts`  
Expected: FAIL until build script is complete.

**Step 3: Complete the build script and docs**

Bundle editor libraries into the client artifact; keep React and Harness runtime modules external to the module-table `require`. Build Host as ESM with runtime peers external. Add install/disable/uninstall/recovery instructions and exact compatibility warning.

**Step 4: Run full local verification**

Run: `pnpm typecheck && pnpm test --run && pnpm build && pnpm pack:plugin`  
Expected: all commands exit 0.

**Step 5: Run mutation checklist**

Temporarily reason through or locally mutate: wrong document id, wrong revision, missing dirty change, empty content, oversized content, Remote rejection, and wrong package version. Confirm at least one named test catches each realistic bug.

**Step 6: Commit**

`git commit -m "build: package verified harness plugin"`

### Task 9: Install transactionally and verify Harness stability

**Files:**
- Create outside repository backup: timestamped copy of `/Users/liuhao/.dsh/profiles/desktop/package.json`, `pnpm-lock.yaml` when present, and `cordis.patch.yml`
- Create: `docs/verification/2026-11-13-installation.md`
- Create deliverables under: `/Users/liuhao/Documents/Codex/2026-11-12/bo-s/outputs/`

**Step 1: Record clean baseline**

Capture application version, signature result, current PID, profile dependency list, current crash-log list, and absence of restart launch jobs. Hash the three profile files that exist.

**Step 2: Back up profile once**

Copy the exact existing profile files to a timestamped backup directory. Record source, destination, size, and SHA-256. Do not copy credentials or session content.

**Step 3: Install through official plugin manager**

Install the packed local bundle using the Plugins UI or `plugin_manager` tool. Do not hand-edit the profile. If the manager reports incompatibility, activation failure, or unexpected dependencies, stop and restore/disable instead of granting a version exemption.

**Step 4: Verify functional behavior**

In a disposable Markdown file: model reads and opens it; source edit; WYSIWYG edit; switch modes; prepare save; normal write tool saves; mark saved; concurrent-edit guard stays dirty; app restart restores internal draft.

**Step 5: Verify stability**

Perform at least three controlled restarts and one cold start. Verify stable PID after a bounded observation window, no restart launch job, no new Host crash log, no repeating activation error, no `0.2.1-alpha.2` dependency, and expected plugin rows only.

**Step 6: Verify disable and recovery**

Disable the bundle with the plugin manager, restart once, and verify Harness starts normally. Re-enable only after the clean disable test. Keep the backup until final acceptance.

**Step 7: Create final evidence and deliverables**

Write actual commands/results/hashes to the verification document, copy the source archive and packed plugin to `outputs`, and link only those final artifacts in the handoff.

**Step 8: Commit**

`git commit -m "docs: record harness installation verification"`
