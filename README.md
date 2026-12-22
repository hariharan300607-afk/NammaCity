# NammaCity

NammaCity is a Bengaluru civic reporting platform for residents, civic officials, and administrators. Residents can submit and follow public-service reports; officials can manage work assigned to their department; administrators can triage reports and manage accounts, departments, and announcements.

## Project layout

- `client/` — React 19, Vite, Tailwind CSS, React Router, Axios, and Leaflet.
- `server/` — Express 5 CommonJS API, MongoDB/Mongoose, JWT authentication, and image uploads.
- `docs/API.md` — API routes and request conventions.

## Run locally

Requirements: Node.js 20.19+ (or 22.12+) and MongoDB 7+ locally or on Atlas.

1. Install backend dependencies and configure its environment:

   ```powershell
   cd server
   npm install
   Copy-Item .env.example .env
   ```

   Set `MONGO_URI` and replace `JWT_SECRET` with a random value of at least 32 characters. Keep `.env` private.

2. Start the API:

   ```powershell
   npm run dev
   ```

   The API listens on port 5000 by default. Check `http://localhost:5000/api/health`.

3. In a separate terminal, install and start the frontend:

   ```powershell
   cd client
   npm install
   Copy-Item .env.example .env
   npm run dev
   ```

   Vite serves the app at `http://localhost:5173`.

4. Create the first admin only after configuring `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters in the backend environment:

   ```powershell
   cd server
   npm run create:admin
   ```

   The one-time command refuses to create another admin once one exists. Official accounts are created by admins in the admin workspace. Public registration always creates citizen accounts.

## Environment variables

Backend variables are documented in [`server/.env.example`](./server/.env.example) and [`server/.env.production.example`](./server/.env.production.example):

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV` | No | `development` or `production`. |
| `PORT` | No | API port; defaults to `5000`. |
| `MONGO_URI` | Yes | MongoDB connection string; production must select the `NammaCity` database. |
| `JWT_SECRET` | Yes | Random signing secret, at least 32 characters. |
| `CLIENT_URL` | Yes in deployment | Allowed frontend origin(s), comma-separated if needed. |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial setup only | Used by the local one-time admin creation command. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Production uploads | Cloudinary credentials; never expose these to the frontend. |
| `CLOUDINARY_FOLDER` | No | Cloudinary folder; defaults to `nammacity`. |

Frontend variables are documented in [`client/.env.example`](./client/.env.example) and [`client/.env.production.example`](./client/.env.production.example):

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | API base URL including `/api`; production builds require a public HTTPS URL. The upload origin is derived from this value. |

Only public URLs belong in `VITE_*` variables. Never put secrets in frontend environment variables.

## Authentication and account security

The existing Bearer-token architecture is retained for compatibility. The browser stores the JWT in `localStorage`; this protects the token from direct server-side exposure but **does not** protect it from JavaScript running through an XSS vulnerability. Use a strict content security policy and avoid untrusted HTML. HttpOnly cookies with CSRF protection are a possible future migration.

Passwords are hashed with bcryptjs. Public registration hard-codes the `citizen` role. Protected API routes verify the JWT, check active account status and role, and compare its token version against the account. Server-side logout increments that version, invalidating all active JWT sessions for the account. Authentication endpoints are rate-limited.

Citizens can mark a report public (the default) or private. Private reports are omitted from public explorer results and can be read only by their owner, an admin, or an official authorized for the assigned department/work. Public detail responses omit citizen account identifiers, emails, and phone numbers and anonymize citizen timeline names.

## Tests and checks

```powershell
cd server
npm test
```

```powershell
cd client
npm test
npm run lint
npm run build
```

The backend tests cover model validation, upload validation, authentication/token revocation, complaint privacy and status transitions, admin safeguards, rate limiting, and database readiness. A MongoDB instance is required to exercise end-to-end account and complaint workflows; see [`docs/API.md`](./docs/API.md) for manual requests.

With the backend running against a local development database, run `node test/integration-local.js` from `server/` for an end-to-end check. It creates uniquely named temporary accounts, report, and category records, then removes them in a `finally` cleanup.

## Deployment

### MongoDB Atlas

1. Create a production cluster, the `NammaCity` database, and a database user.
2. Restrict network access to the Render service where possible; avoid broad IP access for production.
3. Copy the application connection string for the `NammaCity` database to the Render `MONGO_URI` secret. Production startup rejects a URI targeting a different database.

### Render API

1. Create a Render Web Service from this repository using [`render.yaml`](./render.yaml), or set `server/` as the service root directory manually.
2. Render uses Node.js 22.12.0, `npm ci`, and `npm start`; `/api/health` is the current health-check endpoint.
3. Set `MONGO_URI` to the remote production database, `CLIENT_URL` to the exact HTTPS Vercel origin, and all three Cloudinary credentials. Production startup rejects local database/frontend URLs and missing upload credentials. Render generates `JWT_SECRET` from the blueprint; otherwise set a random value of at least 32 characters.
4. Configure the initial admin variables only for the one-time setup. Run `npm run create:admin` against the production database from a trusted local environment, then remove the setup password variables.
5. Confirm `https://<render-host>/api/health` reports a connected database.

### Vercel frontend

1. Import the repository into Vercel and set the project root to `client/`. [`client/vercel.json`](./client/vercel.json) provides the SPA fallback.
2. Set `VITE_API_URL` to the actual Render service URL ending in `/api`. Production builds fail if this is missing, non-HTTPS, local, or not an `/api` URL; do not deploy with a placeholder URL.
3. Deploy, then set the exact Vercel origin in Render's `CLIENT_URL` and redeploy the API.
4. Test registration, sign-in, a complaint submission, official assignment, and status tracking using the deployed services.

## Current limitations

- Development uploads are stored in `server/uploads/`; production uploads require Cloudinary credentials. The upload endpoint validates file extension, MIME type, and image signatures and limits images to 5 MB each.
- Location pins use Leaflet and OpenStreetMap tiles. No reverse geocoder is called. For production traffic, review the [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/) and use an appropriate provider if its limits do not fit.
- The frontend currently uses the existing Bearer-token approach, not HttpOnly cookies.
- Email/SMS notifications and automated department routing are not configured.
- Full end-to-end tests require an isolated MongoDB database and credentials; the included tests are database-independent.
