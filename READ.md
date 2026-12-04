# Start here

Arca's frontend uses TypeScript, Vite, and Tailwind CSS. It connects to the
Arca v1 API for accounts, posts, search, saved posts, and admin tools.

## Run locally

Install Node.js and pnpm, then run:

```sh
pnpm install
cp .env-example .env.local
pnpm dev
```

Open the local URL printed by Vite. The default setup expects the backend at
`http://localhost:20255`.

To use the deployed backend, follow the [API setup instructions](README.md#api-setup).

## Before committing

```sh
pnpm test
pnpm build
```

Check formatting on the files you changed with `pnpm exec prettier --check <files>`.

See [README.md](README.md) for the folder layout, commands, and deployment notes.
