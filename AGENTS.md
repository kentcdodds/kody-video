# AGENTS.md

Kody Video is a mobile-first, on-device "clips camera": hold to record clips, arrange/trim them on a filmstrip timeline, then export/share one video file (see `README.md` for architecture).

## Native Kody app

Use `npm run dev` to start the local Kody app and `npm run check` to validate the
package. Kody serves the entry, client bundle and static assets declared in
`package.json`; there is no separate build step.

## Remix docs

The app is built on the pinned `remix` package (`remix/component` + `remix/route-pattern`),
plus headless popover primitives from `@remix-run/ui` (v0.x, pinned).
For API docs that match the installed version, start from
`node_modules/remix/INDEX.md` (guides + per-export READMEs) instead of hosted docs.

## Shipping

Ship ready PRs by default: once CI is green and Bugbot is clear (valid
feedback addressed), squash-merge and watch the deploy. Do not wait for a
separate "Go" unless the change is high-risk or the user pauses. CodeRabbit
rate-limits do not block. Follow `.cursor/skills/ship-pr/SKILL.md`.

## Cursor Cloud specific instructions

Code-changing agents push their branch and create or update the pull request
with Cursor Cloud `ManagePullRequest` (Kent C. Dodds account) before finishing.
`@kentcdodds/cursor` `createAgent` always enables those tools. Never have
Kody/workflows/GitHub create the initial PR as a substitute.

Contributor and cloud-agent docs live in `docs/contribute/`:

- [`environment.md`](docs/contribute/environment.md) — required Node version (`>=24.3.0`) and dependency/install caveats.
- [`running-and-testing.md`](docs/contribute/running-and-testing.md) — dev server, lint, unit, and e2e/smoke test commands.
- [`manual-camera-testing.md`](docs/contribute/manual-camera-testing.md) — driving the camera/record/export flow in a headless VM.
- [`inbound-contributions.md`](docs/contribute/inbound-contributions.md) — inbound CLA for outside pull requests.
