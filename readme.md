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

- **Work with Pinku:** Start or pause a gentle countdown while Pinku keeps the
  current tiny step in focus.
- **Tiny steps:** Complete suggested steps one at a time; edit or skip steps in
  the task list.
- **Supportive timer:** When the timer ends, Pinku offers an encouraging
  10-minute extension.
- **Task list:** Add a task with an estimated duration and optional real
  deadline, choose a priority, and mark tasks complete.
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

**Planned for the full-stack milestone:** Node.js, Express.js, MongoDB, and
Mongoose. These backend technologies are not integrated yet.

## Architecture

```text
Browser
└── React + Vite
    ├── src/App.jsx          Views, task/timer state, and interactions
    ├── src/styles.css       Responsive metallic-pink interface
    ├── src/App.test.jsx     UI workflow tests
    └── assets/              Pinku character and static UI mockup

Planned, not implemented:
React client → Express/Node API → MongoDB
```

The current prototype keeps state in React while the page is open. The
planned full-stack version will move task and session data behind a validated
Express API and persist it in MongoDB.

## Run locally

### Requirements

- Node.js 18 or newer
- npm

### Install and start

From the repository root:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

### Test and build

```bash
npm test
npm run build
```

The production frontend bundle is generated in `dist/`.

## Current limitations and next steps

- Tasks, timer state, rewards, and the sample streak are not persisted.
- The task list currently uses example tasks and a simple deadline-based
  ordering; the displayed manual priority is not yet used for automatic
  scheduling.
- There is no Express API, MongoDB connection, authentication, or backend
  validation yet.
- The compact navigation rail is part of the browser UI; it does not remain
  open after the app is closed.

Planned work: add an Express API and MongoDB models, persist tasks and active
sessions, validate inputs and return consistent errors, then add backend/API
tests and verify the end-to-end workflows.

## MongoDB Atlas ERD and connection check

The database ERD and MongoDB collection setup script are in
[`docs/erd.md`](docs/erd.md) and [`backend/setup-mongodb.js`](backend/setup-mongodb.js).
In PowerShell, set `MONGODB_URI` to your Atlas connection string, then run
`mongosh "$env:MONGODB_URI" --file backend/setup-mongodb.js` to ping the
database and create the validated collections and indexes. A success message
confirms Atlas accepted the connection; `ok: 1` from the ping is the direct
connectivity check. Atlas must have a database user configured and your current
IP allowed under Network Access. This sets up the database only; the React
prototype does not yet read or write these collections.

## Development with Code0

Code0 was used as a development assistant through the VS Code extension. The
following examples distinguish assistance from verification:

| Development activity | How Code0 helped | Independent check and outcome |
| --- | --- | --- |
| Clarifying the user workflow | Helped organize task capture, optional deadlines, estimated time, tiny steps, rewards, and the timer-expiry prompt into requirements. | The user clarified the priority tie-break, what happens when a timer prompt is missed, and that steps can be edited or skipped. The UI scope follows those decisions. |
| Exploring the interface direction | Helped create a static screen concept from the supplied mascot and reference screenshots. | The generated PNG was opened and visually inspected. It is included above as a design preview, not presented as a running-app screenshot. |
| Implementing the React prototype | Helped build the three views, icon-only navigation, timer, task interactions, and styling. | The implementation includes React Testing Library cases for initial navigation, switching views, adding a task, completing a step, and timer controls. Run `npm test` locally to verify them; test results are not claimed here. |

Code0-generated code was reviewed against the requested flows. The React tests
are intended as a repeatable check; the full-stack API/database behavior still
needs to be implemented and tested before this project meets the complete
MERN assessment requirements.
