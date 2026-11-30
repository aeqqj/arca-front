# arca-front

## Local development

The default local setup uses an empty `VITE_API_URL`, so Vite proxies `/api`
requests to the Arca v1 API at `http://localhost:20255`. Copy
`.env-example` to `.env.local` before starting Vite:

```sh
cp .env-example .env.local
pnpm dev
```

To use the deployed API during local development, set the following values in
`.env.local` and restart Vite. The browser sends `/api` requests to its own Vite
origin, so local development works on any Vite port.

```dotenv
ARCA_API_PROXY_TARGET=https://arca-backend.dcism.org
VITE_API_URL=
```

Production deployments can set `VITE_API_URL` for direct browser calls from an
origin allowed by the API, or serve the frontend with a same-origin `/api`
proxy.

Authentication uses the backend's v1 contracts: registration sends
`first_name`/`last_name`, while login and token refresh use the backend's
`access_token`/`refresh_token` response fields. Registration returns a message
only, so the app navigates to sign-in after a successful registration; it does
not assume registration creates a session.
