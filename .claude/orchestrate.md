# Orchestration facts for switch-to.eu

## Hazards

- This repository is public. Do not write secrets, private URLs or personal data in a commit, an issue or a pull request.
- `main` is the production branch. Vercel deploys each push to `main`.
- There is no `dev` branch. Give `--base origin/main` to a kit command that has a default base of `origin/dev`.
- Do not run `pnpm build` while `pnpm dev` runs in the same checkout. They share the `.next` folder.

## Environment

- Use Node 24 and the pnpm version in `package.json`.
- `pnpm test:redis` and the integration stage of the wave need Docker. They start throwaway Redis containers.
- `pnpm --filter @switch-to-eu/website-tool test:live` calls real DNS, WHOIS and HTTP servers. No gate runs it.

## Conventions

- Scan: `node .github/release-gate/security.mjs`
- Typecheck: `pnpm typecheck`
- Lint and guards: `pnpm lint` (only the guards: `pnpm lint:guards`)
- Unit tests: `pnpm test`
- Integration tests: `pnpm test:redis`
- A test file is in the `test/` folder of its package. Its name ends in `.<kind>.test.ts`.
