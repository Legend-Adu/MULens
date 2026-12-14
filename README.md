# MULens — Campus Memories & Community Platform

MULens is a web-based campus media archive for preserving, exploring, and sharing university memories. It brings student photographs, albums, campus stories, and event information together in one place, with member accounts and an administrator review workflow.

## Overview

The platform is designed around three user experiences:

- **Visitors** can explore public campus content and discover memories by category.
- **Members** can create an account, manage their profile, and submit memories or campus stories for review.
- **Administrators** can review submissions and manage featured content, campus events, and community stories through protected administrative tools.

## Key Features

### Campus discovery
- Homepage with a rotating campus-image slideshow.
- Search and category-based discovery for campus memories.
- Gallery with photo and album viewing.
- Lightbox-style image viewing for a closer look at photographs.
- Theme toggle and responsive navigation for desktop and mobile screens.

### Community contributions
- Member registration and sign-in.
- Profile information for campus contributors.
- Memory and photo-album submissions.
- Campus Voices submissions, including anonymous contributions.
- Submission moderation before content is made public.

### Featured content and events
- Photo of the Week / Spotlight.
- Campus Events listing and event information.
- Featured Campus Voices.

### Administration
- Review queue for submitted memories.
- Approve, reject, or delete memory submissions.
- Manage campus events.
- Review, approve, reject, delete, and feature Campus Voices.
- Update or clear the Photo of the Week.

## Technology Stack

| Area | Technology |
| --- | --- |
| Frontend | HTML, CSS, JavaScript, TypeScript, React |
| UI and styling | Bootstrap 5, Bootstrap Icons, Tailwind CSS |
| Build tooling | Vite, TypeScript, esbuild |
| Local application server | Node.js, Express |
| Backend functions and hosting | Netlify Functions, Netlify |
| Authentication and database | Supabase Auth, PostgreSQL |
| Media storage | Supabase Storage |

## Application Architecture

The browser application communicates with backend endpoints for account checks, submissions, and administrative operations.

- **Supabase Auth** manages member identity and sessions.
- **Supabase PostgreSQL** stores memory records and user-role information.
- **Supabase Storage** stores uploaded media and selected site configuration files.
- **Netlify Functions** provide server-side endpoints for submissions, moderation, events, Campus Voices, and featured content.
- **Netlify Hosting** serves the built frontend and routes `/api/*` requests to the corresponding functions.

Administrative endpoints verify the access token, look up the user's role, and require the higher MFA assurance level (`aal2`) before allowing privileged actions.

## Project Structure

```text
MULens/
├── index.html
├── package.json
├── package-lock.json
├── netlify.toml
├── server.ts
├── netlify/
│   ├── functions/
│   │   ├── auth-status.ts
│   │   ├── admin-action.ts
│   │   ├── submit.ts
│   │   ├── migrate.ts
│   │   ├── set-potw.ts
│   │   ├── manage-events.ts
│   │   ├── submit-voice.ts
│   │   └── manage-voices.ts
│   └── lib/
│       └── authorization.ts
└── src/
    ├── css/
    ├── js/
    ├── App.tsx
    ├── data.ts
    └── main.tsx
```

## Getting Started

### Requirements

- Node.js (LTS recommended)
- npm
- A Supabase project configured for the application

### 1. Clone the repository

```bash
git clone https://github.com/Legend-Adu/MULens.git
cd MULens
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a local environment file named `.env` in the project root. Add the following values:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
```

Replace the placeholders with the values from your Supabase project.

**Important:** The service-role key is server-only. Do not prefix it with `VITE_`, expose it in browser code, commit it to Git, or share it publicly. Configure the same server-side variables in the hosting provider's environment settings.

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Create a production build

```bash
npm run build
```

The frontend build is generated in the `dist/` directory.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the local Express and Vite development server. |
| `npm run build` | Builds the frontend and bundles the local server entry point. |
| `npm start` | Starts the bundled server after a successful build. |
| `npm run lint` | Runs the TypeScript compiler checks. |
| `npm run clean` | Removes generated build output. |

## Backend API Endpoints

The Netlify configuration maps requests under `/api/*` to Netlify Functions.

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/auth-status` | GET | Checks the current authenticated user's role and MFA assurance level. |
| `/api/submit` | POST | Accepts a member memory submission and stores it with pending status. |
| `/api/admin-action` | POST | Handles administrator memory approval, rejection, and deletion. |
| `/api/migrate` | POST | Handles migration of legacy local media and memory records. |
| `/api/set-potw` | POST | Sets or clears the Photo of the Week. |
| `/api/manage-events` | GET, POST | Reads and manages campus event information. |
| `/api/submit-voice` | POST | Accepts a Campus Voice submission for review. |
| `/api/manage-voices` | GET, POST | Reads and manages Campus Voices and featured voice settings. |

## Deployment

MULens is configured for Netlify in `netlify.toml`.

1. Connect the GitHub repository to a Netlify site.
2. Use `npm run build` as the build command.
3. Use `dist` as the publish directory.
4. Ensure the Netlify Functions directory is set to `netlify/functions` (already specified in `netlify.toml`).
5. Add the required Supabase environment variables in the Netlify site settings.
6. Deploy and verify the homepage, authentication flow, media loading, submissions, and protected administrator actions.

Keep production credentials in environment settings; never store secrets in source files.

## Data and Access Notes

- Public gallery queries are intended to return approved memories.
- New member memory submissions are assigned a pending status by the backend.
- Public Campus Voices responses include approved entries.
- Administrative actions require a verified account with the administrator role and MFA assurance level `aal2`.
- The Supabase service-role key must remain on the server.

## Team

**Team 04 — Project 300 (CSE-417)**

- **Shariar Adnan** — 232-115-050
- **Dia Mozumder** — 232-115-077

---

MULens — Where Moments Become Memories.
