# MULens — Campus Memories & Community Platform

MULens is a campus media archive designed to help the university community preserve, discover, and share photographs and stories from campus life. The platform brings together a public memory gallery, member contributions, campus events, featured content, and an administrator review workflow.

## Overview

MULens supports three main types of visitors:

- **Visitors** can browse published memories, explore campus events, and read approved Campus Voices.
- **Members** can sign in, manage their profile, and submit photographs or stories for review.
- **Administrators** can review submissions and manage published memories, events, featured content, and Campus Voices through protected tools.

## Features

### Explore campus memories
- Homepage with a campus-image hero slideshow.
- Search and category filters for discovering memories.
- Photo gallery with album navigation and enlarged image viewing.
- Spotlight / Photo of the Week.
- Campus events and event information.
- Responsive navigation and light/dark theme controls.

### Member contributions
- Member registration and sign-in.
- Profile information for contributors.
- Photo, memory, and album submissions.
- Campus Voices submissions, with an anonymous submission option.
- New memory submissions are held for review before publication.

### Administration
- Review and moderate submitted memories.
- Approve, reject, and delete memory submissions.
- Create and manage campus events.
- Review and manage Campus Voices.
- Feature a Campus Voice.
- Set or clear the Photo of the Week.

## Technology

| Layer | Technologies |
| --- | --- |
| Frontend | HTML5, CSS3, JavaScript modules |
| UI components and styling | Bootstrap 5, Bootstrap Icons, custom CSS |
| Motion and presentation | AOS |
| Development and build | Node.js, Vite, TypeScript, esbuild |
| Local application server | Express |
| Production hosting and serverless endpoints | Netlify, Netlify Functions |
| Authentication and database | Supabase Auth, PostgreSQL |
| Media and configuration storage | Supabase Storage |

## Architecture

The frontend communicates with backend endpoints for authentication checks, member submissions, and administrative operations.

- **Supabase Auth** handles member authentication and access tokens.
- **PostgreSQL** stores memory records and user-role information.
- **Supabase Storage** stores uploaded media and application configuration files, including event and Campus Voices data.
- **Netlify Functions** provide server-side handlers for authentication checks, submissions, moderation, events, migration, and featured content.
- **Express** runs the local development server and maps local API requests to the same function handlers.
- **Netlify** hosts the production build and routes requests under `/api/*` to the corresponding functions.

Administrative operations are checked on the server. Protected handlers validate the access token, verify the account and current role, and require the administrator MFA assurance level (`aal2`).

## Project Structure

```text
MULens/
├── index.html
├── package.json
├── package-lock.json
├── netlify.toml
├── server.ts
├── .env.example
├── netlify/
│   ├── functions/
│   │   ├── auth-status.ts
│   │   ├── submit.ts
│   │   ├── admin-action.ts
│   │   ├── migrate.ts
│   │   ├── set-potw.ts
│   │   ├── manage-events.ts
│   │   ├── submit-voice.ts
│   │   └── manage-voices.ts
│   └── lib/
│       └── authorization.ts
└── src/
    ├── css/
    └── js/
```

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm
- A Supabase project configured for MULens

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

Use `.env.example` as a reference and create a local `.env` file. Configure the Supabase project URL and publishable key for the frontend, and the required server-side credentials for backend functions.

Keep privileged credentials, especially the Supabase service-role key, on the server only. Never prefix a privileged key with `VITE_`, expose it in browser code, paste real credentials into documentation, or commit a populated `.env` file.

The repository's `.gitignore` excludes local `.env*` files while allowing the example template.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Build for production

```bash
npm run build
```

The production frontend is generated in the `dist/` directory.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the local Express and Vite development server. |
| `npm run build` | Builds the frontend and bundles the server entry point. |
| `npm start` | Starts the bundled server. |
| `npm run lint` | Runs the TypeScript compiler checks. |
| `npm run clean` | Removes generated build output. |

## Backend Endpoints

The Netlify configuration routes `/api/*` requests to Netlify Functions.

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/auth-status` | GET | Checks the signed-in user's role and MFA assurance level. |
| `/api/submit` | POST | Receives a member memory submission and stores it as pending review. |
| `/api/admin-action` | POST | Processes administrator approval, rejection, and deletion actions for memories. |
| `/api/migrate` | POST | Handles administrator-authorized migration of legacy memory data and media. |
| `/api/set-potw` | POST | Sets or clears the Photo of the Week. |
| `/api/manage-events` | GET, POST | Reads public event data and processes administrator event-management actions. |
| `/api/submit-voice` | POST | Receives a Campus Voice submission for review. |
| `/api/manage-voices` | GET, POST | Returns approved public voices and processes administrator management actions. |

## Deployment

MULens is configured for Netlify through `netlify.toml`.

1. Connect the GitHub repository to a Netlify site.
2. Set the build command to `npm run build`.
3. Set the publish directory to `dist`.
4. Set the Functions directory to `netlify/functions`.
5. Add the required environment variables in the Netlify site settings. Keep server-only credentials private.
6. Deploy, then verify the homepage, authentication, media loading, submissions, and protected administrator actions.

## Privacy and Security

- Do not commit API keys, access tokens, passwords, service-role keys, or populated environment files.
- Do not include student IDs, private email addresses, phone numbers, or other personal identifiers in public project documentation.
- Keep privileged database credentials in server-side environment settings only.
- Administrator actions are validated by backend authorization checks and the required MFA assurance level.
- New memory submissions are stored for review rather than being published immediately.
- Anonymous Campus Voices are displayed without the contributor's name, department, batch, or avatar in the public response.
- Contributors should avoid including sensitive personal information in public submissions.

MULens — Where Moments Become Memories.
