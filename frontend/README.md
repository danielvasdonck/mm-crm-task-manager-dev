# Mind Melt CRM frontend

The frontend uses React 19, Vite, TypeScript, Tailwind CSS 4, and UI SDK.

## Local development

Install dependencies with `npm install`, then run `npm run dev`. Vite serves the app on port 5173 and proxies `/api` requests to the backend at `http://localhost:3000`. Set `VITE_API_URL` to a full API base URL (including `/api/v1`) when a proxy is not used.

Run `npm run build` to create a production build and `npm run preview` to preview it locally.

Before using UI SDK, follow `AGENTS.md` and the installed `ui-sdk` skill.
