# Tarebox

Start with [`docs/HANDOFF.md`](docs/HANDOFF.md) for project status, uncommitted work, known issues
and the roadmap. Keep it updated at the end of a session.

- Any frontend work reads [`DESIGN.md`](DESIGN.md) first (Tarebox: gray, ink, one blue, a steel weight).
- `apps/web` runs Next 16 with Cache Components. Read `apps/web/AGENTS.md` and the bundled docs in
  `node_modules/next/dist/docs` before using Next APIs.
- Use `corepack pnpm`. The global pnpm shim on this machine is broken.
- `pnpm check` runs lint, typecheck and unit tests. Docker is needed for integration tests and the
  sandbox.
