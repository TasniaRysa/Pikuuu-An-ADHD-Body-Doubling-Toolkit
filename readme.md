# Pinku

**A gentle body-doubling toolkit for turning task freeze into one tiny next step.**

Pinku is designed for people with ADHD and executive dysfunction.
It implements some common ADHD coping mechanisms such as body doubling (Working under someone's monitoring / company), fake deadlines (implemented by timers), and breaking down tasks into ridiculously small parts. It also helps users to avoid task freeze by assigning priority to task. It also uses the dopamine reward mechanism by giving rewards (coins) for every small steps

Our Approach:
 The system pairs a friendly mascot with a soft work timer, small editable steps, and encouraging progress rewards. The goal is not to do everything at once: it is to make
starting feel possible.

> **Project status:** Pinku is currently a frontend prototype. The React
> interface and local interactions are implemented, but Express APIs and
> MongoDB persistence are not yet connected. Task data is sample/in-memory
> state and resets when the page reloads. This repository is not yet a complete
> MERN application.

## Interface preview

The concept uses a metallic-pink visual theme, a dark-purple body-doubling
stage, and a compact icon-only navigation rail. The Work with Pinku view opens
first; the rail switches to the task list and stats.

![Pinku body-doubling screen mockup](assets/pinku-ui-mockup.png)

The preview is a static mockup. The running React prototype is the interactive
version.

## Features in the current prototype

- **Personal account:** Sign up and log in to keep Pinku data attached to your
  own account; each account has private tasks, sessions, notifications, and
  rewards.
- **Work with Pinku:** Start or pause a gentle countdown while Pinku keeps the
  current tiny step in focus.
- **Tiny steps:** Complete suggested steps one at a time; edit or skip steps in
  the task list.
- **Supportive timer:** When the timer ends, Pinku offers an encouraging
  10-minute extension.
- **Task list:** Add a task with an estimated duration and optional real
  deadline, choose a priority, and mark tasks complete.
- **Daily start reminders:** Add multiple recurring start times in the task
  list. Pinku reminds you at those times; the timer only starts when you
  choose to start it.
- **Progress view:** See step coins, task diamond stars, and a sample
  consistency streak.
- **Icon-only navigation:** Switch between Work with Pinku, Task list, and
  Stats. Buttons have accessible names for screen readers.

## Technology

- React 18
- Vite
- JavaScript and CSS
- Lucide icons
- Vitest, React Testing Library, and jsdom for UI tests
- Node.js, Express, MongoDB Atlas, and Mongoose
- Argon2id password hashes and MongoDB-backed server sessions

## Architecture

```text
Browser
├── /                       Cloud-image landing page and signup/login
└── /app                    Authenticated Pinku workspace
    └── React + Vite → /api (development proxy)
                       └── Express → MongoDB Atlas
```

The API persists users, tasks and tiny steps, focus sessions, notifications,
and coin/diamond rewards. Each record is scoped to the signed-in user. Passwords
are stored as Argon2id hashes, and an HttpOnly server-side session cookie keeps
the browser signed in. The sample streak is still illustrative; email
verification and password reset are not implemented.

Daily reminder times and the user's IANA timezone are stored with their account.
When Pinku is open at a scheduled time, it can send a browser notification (with
permission) and save the reminder in the notification collection. Notifications
while the browser is closed are not supported yet; the timer is never started
automatically by a reminder.

## Run locally

### Requirements

- Node.js 22 or newer
- npm
- MongoDB Atlas database and `mongosh` (only if applying the optional database
  validators/indexes from `backend/setup-mongodb.js`)

### Configure Atlas and start

Create an Atlas database user and allow your current IP under **Network
Access**. Copy `backend/.env.example` to `backend/.env`, then set `MONGODB_URI`
to the Atlas connection string and replace `SESSION_SECRET=CHANGE_ME` with a
private random value of at least 32 characters (for example, two concatenated
UUIDs). URL-encode special characters in the Atlas database-user password.
Keep `backend/.env` private; it is ignored by Git.

To enable AI-generated tiny steps, set these backend-only values in
`backend/.env`:

- `OPENROUTER_API_KEY`: create a key in
  [OpenRouter settings](https://openrouter.ai/settings/keys).
- `OPENROUTER_MODEL`: a model slug currently available on OpenRouter's free
  tier, chosen from [OpenRouter free models](https://openrouter.ai/models?max_price=0).

Never place the OpenRouter key in React, Vite, or another frontend environment
file. Pinku sends only the task title and estimated duration to OpenRouter.
Free-model availability and quotas are shared across Pinku users and can
change, so generation can fall back immediately to keyword templates. Known
demo tasks are reused from prewritten cached steps and never call OpenRouter.
The cache covers "Work on the project proposal", "Tidy my desk (just a little)",
and "Reply to Maya's message"; signed-in and guest views reuse those existing
demo step lists.
Generated or fallback steps are saved in the task's existing `steps` array;
loaded and edited tasks are not sent to OpenRouter again.

From the repository root, install dependencies:

```bash
npm install
```

Start the API in one terminal:

```bash
npm run dev:api
```

Start the React app in another terminal:

```bash
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`) and create an account.
After signup or login, Pinku opens at `/app`. During local development, Vite
proxies `/api` requests to Express on port 3001.

Check Atlas/API connectivity at `http://localhost:3001/api/health`. A ready
response is HTTP 200 with `{"status":"ready","database":"connected"}`. A
503/not-ready response means the API cannot currently reach MongoDB. The API
waits for Atlas during startup; if it cannot connect initially, check the
terminal error, URI, Atlas database-user credentials, and Network Access IP
allowlist. Never put the Atlas URI in frontend code or share/commit it.

Mongoose creates collections as the app writes data. To install the explicit
collection validators and indexes in the ERD, run this optional command from
PowerShell after setting `MONGODB_URI`:

```powershell
mongosh "$env:MONGODB_URI" --file backend/setup-mongodb.js
```

### Test and build

```bash
npm test
npm run build
```

The production frontend bundle is generated in `dist/`.

## Current limitations and next steps

- The sample streak is illustrative and is not persisted.
- Task ordering is deadline-based; the displayed manual priority is not yet
  used for automatic scheduling.
- Email verification and password reset are not implemented.
- The compact navigation rail is part of the browser UI; it does not remain
  open after the app is closed.

## MongoDB Atlas ERD and connection check

The database ERD and MongoDB collection setup script are in
[`docs/erd.md`](docs/erd.md) and [`backend/setup-mongodb.js`](backend/setup-mongodb.js).
Mongoose creates collections as Pinku first writes data. The API uses the same
Atlas database for account and app data; the API health URL above is the
connection check. To apply the explicit collection validators and indexes
instead, follow the optional `mongosh` setup command in the local setup steps.

## Development with Code0

Code0 was used as a development assistant through the VS Code extension. The
following examples distinguish assistance from verification:

| Development activity | How Code0 helped | Independent check and outcome |
| --- | --- | --- |
| Clarifying the user workflow | Helped organize task capture, optional deadlines, estimated time, tiny steps, rewards, and the timer-expiry prompt into requirements. | The user clarified the priority tie-break, what happens when a timer prompt is missed, and that steps can be edited or skipped. The UI scope follows those decisions. |
| Implementing the Pinku account flow | Added the cloud-background landing page, signup/login, MongoDB-backed sessions and user-scoped task/reward APIs, then connected the existing app UI to them. | `npm test` passed 11 tests and `npm run build` completed. The Atlas connection was not tested here; use `/api/health` with your configured Atlas URI. |

The backend auth tests use isolated test models; they do not require or verify
the user's live Atlas cluster.
