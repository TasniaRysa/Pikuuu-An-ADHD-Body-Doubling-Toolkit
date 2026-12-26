# Pinku

### A body-doubling and task-management toolkit for turning task freeze into one tiny next step.

Pinku is a full-stack productivity application designed to make task initiation and completion more manageable for people with ADHD and executive dysfunction.

Instead of treating a task as one overwhelming activity, Pinku breaks it into smaller, actionable steps. It combines a focus timer, task prioritisation, AI-generated micro-steps, recurring reminders, and a reward system to help users make progress one step at a time.

**Pinku is a functional MERN-stack application** with a React frontend, an Express and Node.js backend, and MongoDB persistence.

---

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Application Architecture](#application-architecture)
- [Database Design](#database-design)
- [Authentication and Security](#authentication-and-security)
- [AI Integration](#ai-integration)
- [Reward System](#reward-system)
- [Code0 Development Workflow](#code0-development-workflow)
- [Getting Started](#getting-started)
- [Testing](#testing)
- [Current Limitations](#current-limitations)

---

## Features

### 1. Personal Accounts and Authentication
- Account registration and login.
- Password hashing using Argon2id.
- MongoDB-backed server-side sessions.
- Persistent login through an HttpOnly session cookie.
- User-specific tasks, focus sessions, notifications, and rewards.
- Logout and session invalidation.

### 2. Work with Pinku
- A dedicated workspace for focusing on one task at a time.
- Countdown-based focus timer.
- Start and pause controls.
- Tiny-step focus display.
- An optional 10-minute extension when the timer ends.

### 3. Task Management
- Create, edit, and delete tasks.
- Set estimated completion time.
- Add optional deadlines.
- Assign task priority using a 1–5 star system.
- Mark tasks as complete.
- View unfinished and completed tasks.
- Organise tasks around their next actionable steps.

### 4. AI-Powered Tiny Steps
Pinku uses OpenRouter to generate small, actionable steps from a task title and estimated duration.

The generation prompt follows three stages:

| Stage | Purpose |
|---|---|
| Start | Small actions that help the user begin |
| Action | The actual work divided into manageable steps |
| Test | Checking completion and putting things away |

Generated steps are saved with their parent task in MongoDB. Users can edit, add, or remove steps instead of being restricted to the AI-generated suggestions.

Pinku also supports manually supplied steps.

### 5. Focus Sessions
- Records focus sessions associated with a task.
- Stores session start and end times.
- Tracks session status: active, completed, or abandoned.
- Persists session records in MongoDB.

### 6. Recurring Daily Start Reminders
- Users can configure up to eight daily start times.
- Stores the user's timezone.
- Shows browser notifications when the application is open at a scheduled time.
- Saves reminder notifications in the database.
- Reminders do not automatically start a focus timer.

### 7. Gamified Progress and Rewards
Pinku uses two reward types:

- **Coins:** Earned by completing individual tiny steps.
- **Diamonds:** Earned by completing an entire task.

The reward history is stored separately from the user's current balances, allowing the application to maintain a record of earned rewards.

### 8. Progress and Navigation
- Dedicated Work, Task List, and Stats views.
- A compact icon-based navigation rail.
- Progress indicators for coins and diamonds.
- Accessible button labels for screen readers.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 |
| Build tool | Vite |
| Routing | React Router |
| Styling | CSS |
| Icons | Lucide React |
| Backend | Node.js |
| API framework | Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | Express Session |
| Session storage | connect-mongo |
| Password security | Argon2id |
| AI integration | OpenRouter API |
| Security middleware | Helmet, express-rate-limit |
| Testing | Vitest, React Testing Library, jsdom |

---

## Application Architecture

Pinku follows a client-server architecture. The React application communicates with an Express REST API, which handles authentication, application logic, AI requests, and database operations.

```mermaid
flowchart TD
    U["User"] --> FE

    subgraph CLIENT["Frontend"]
        FE["React + Vite"]
        ROUTER["React Router"]
        UI["Pinku Workspace<br/>Tasks · Timer · Stats"]
        FE --> ROUTER
        ROUTER --> UI
    end

    UI <-->|"HTTP / JSON<br/>Session Cookie"| API

    subgraph SERVER["Backend · Node.js + Express"]
        API["Express REST API"]
        AUTH["Authentication<br/>Argon2id · Sessions"]
        TASK["Task & Step Management"]
        FOCUS["Focus Session Management"]
        REWARD["Reward Management"]
        REMINDER["Preferences & Notifications"]
        AI["AI Step Generator"]
        API --> AUTH
        API --> TASK
        API --> FOCUS
        API --> REWARD
        API --> REMINDER
        TASK --> AI
    end

    AUTH --> DB
    TASK --> DB
    FOCUS --> DB
    REWARD --> DB
    REMINDER --> DB

    DB[("MongoDB Atlas")]
    AI -->|"Task title + estimated time"| OR["OpenRouter API"]
```

### Request Flow

1. A user interacts with the React interface.
2. The frontend sends an HTTP request to the Express API.
3. Express checks the session and validates the request.
4. The relevant backend logic executes.
5. Mongoose reads or updates the appropriate MongoDB collection.
6. The API returns the result to the frontend.
7. The frontend updates the displayed application state.

During local development, Vite proxies `/api` requests to the Express server running on port `3001`.

---

## Database Design

Pinku uses MongoDB collections rather than relational SQL tables. Mongoose models define the document structures, validation rules, relationships, and indexes.

### Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ TASKS : creates
    USERS ||--o{ FOCUS_SESSIONS : starts
    TASKS ||--o{ FOCUS_SESSIONS : tracks
    USERS ||--o{ NOTIFICATIONS : receives
    TASKS o|--o{ NOTIFICATIONS : relates_to
    USERS ||--o{ REWARDS : earns
    TASKS o|--o{ REWARDS : generates
    USERS ||--o{ LOGIN_SESSIONS : authenticates

    USERS {
        ObjectId _id PK
        string email UK
        string displayName
        string passwordHash
        number coinBalance
        number diamondBalance
        array dailyStartTimes
        string timezone
        date createdAt
        date updatedAt
    }

    TASKS {
        ObjectId _id PK
        ObjectId userId FK
        string title
        string priority
        number priorityStars
        date deadline
        number estimatedMinutes
        array steps
        boolean completed
        date createdAt
        date updatedAt
    }

    FOCUS_SESSIONS {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId taskId FK
        date startedAt
        date endedAt
        number estimatedMinutes
        string status
    }

    NOTIFICATIONS {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId taskId FK
        string type
        string message
        date scheduledAt
        date readAt
    }

    REWARDS {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId taskId FK
        string type
        number amount
        string reason
        date earnedAt
    }

    LOGIN_SESSIONS {
        string _id PK
        string sessionData
        date expires
    }
```

### Collection Overview

| Collection | Purpose | Important fields |
|---|---|---|
| `users` | Account and preference information | email, displayName, passwordHash, coinBalance, diamondBalance, dailyStartTimes, timezone |
| `tasks` | User-created tasks and their tiny steps | userId, title, priorityStars, deadline, estimatedMinutes, steps, completed |
| `focus_sessions` | Records timer sessions | userId, taskId, startedAt, endedAt, estimatedMinutes, status |
| `notifications` | Stores reminders and other notifications | userId, taskId, type, message, scheduledAt, readAt |
| `rewards` | Reward transaction history | userId, taskId, type, amount, reason, earnedAt |
| `sessions` | Server-side login session storage | session ID, session data, expiration |

### Embedded Task Steps

Tiny steps are stored as embedded subdocuments inside the `tasks` collection rather than as a separate collection.

Each step contains:

```json
{
  "_id": "ObjectId",
  "title": "Open the project file",
  "completed": false,
  "completedAt": null
}
```

This keeps each task and its associated steps together, making task retrieval and step updates straightforward.

### Database Relationships and Constraints

- Every task belongs to a user through `userId`.
- Every focus session belongs to both a user and a task.
- Notifications and rewards may optionally reference a task.
- Each account has its own coin and diamond balances.
- The rewards collection maintains the individual reward records.
- Task priority is represented by a 1–5 star value.
- Each user can configure up to eight unique daily reminder times.
- MongoDB indexes support common queries involving users, task status, priority, deadlines, focus sessions, notifications, and rewards.

The database setup script is available at `backend/setup-mongodb.js`. It creates collections with MongoDB JSON Schema validators and configures indexes.

The detailed ERD is also available at [`docs/erd.md`](docs/erd.md).

---

## Authentication and Security

Pinku uses server-side session authentication rather than storing authentication tokens in browser local storage.

The authentication flow includes:

1. The user submits registration or login credentials.
2. Passwords are hashed using Argon2id.
3. The backend validates credentials and creates a server-side session.
4. The session is stored in MongoDB using `connect-mongo`.
5. The browser receives an HttpOnly session cookie.
6. Protected API endpoints check the authenticated user's session before accessing application data.

Additional security measures include:

- Authentication rate limiting.
- Session regeneration after successful login and registration.
- User-scoped database queries.
- Input validation and Mongoose schema validation.
- Helmet security middleware.
- Duplicate-account handling.
- Centralised API error handling.

Sensitive values such as the MongoDB connection string, session secret, and OpenRouter API key are configured through backend environment variables.

---

## AI Integration

Pinku uses the OpenRouter Chat Completions API to generate small steps for a task.

### Input

The AI service receives:

- Task title.
- Estimated duration.

### Processing

The system sends a structured prompt instructing the model to divide a task into three conceptual stages: Start, Action, and Test.

The generated response is parsed and validated before being saved.

The validation process checks that:

- The response contains a valid array of steps or supported structured JSON.
- Each step has a valid title.
- At least three steps are returned.
- Step titles do not exceed 240 characters.

### Output

The resulting steps are stored in the task's `steps` array. The `stepsSource` field distinguishes AI-generated steps from manually supplied steps.

OpenRouter model availability and quotas depend on the configured provider model and account. If generation is unavailable or returns an invalid response, the API reports an appropriate error rather than silently treating the generation as successful.

---

## Reward System

Pinku uses a transactional reward mechanism to keep task progress and reward balances consistent.

| User action | Reward |
|---|---|
| Complete one tiny step | 1 coin |
| Skip one tiny step | 1 coin |
| Complete an entire task | 1 diamond, plus coins for any remaining unfinished steps |

Reward records and balance updates are performed within MongoDB transactions.

This prevents the task from being marked complete while its corresponding rewards are only partially recorded.

The `users` collection stores the current balances, while the `rewards` collection acts as the reward history.

---

## Development with Code0

Code0 was used as a development assistant through its VS Code extension during Pinku's development.

It supported different stages of the development process, including requirements clarification, implementation, debugging, and code organisation. The development work was divided into focused activities rather than relying on a single prompt to generate the entire application.

### Development Activities

| Activity | How Code0 was used |
|---|---|
| 1. Pinku interface and workflow | Helped translate the body-doubling concept into application requirements and implement the React interface, including the workspace, task list, timer, navigation, and progress views. |
| 2. Database design and connection | Assisted with the MongoDB data model, collection relationships, Mongoose schemas, database setup, and connection configuration. |
| 3. Authentication and account management | Assisted with registration, login, password hashing, session management, protected routes, and user-specific data access. |
| 4. Task management and rewards | Assisted with task creation and editing, priority handling, tiny-step management, completion logic, and coin/diamond reward updates. |
| 5. AI-generated task steps | Assisted with integrating OpenRouter, designing the generation prompt, parsing structured responses, and validating generated steps. |
| 6. Focus sessions and reminders | Assisted with implementing focus-session records, recurring daily start preferences, timezone handling, and notification persistence. |

### Independent Verification

Code0 was used as an assistant, not as a substitute for testing or understanding the application.

The implementation was reviewed through code inspection, application testing, and manual workflow verification.

The following end-to-end workflows were manually tested:

- Creating a new account.
- Logging out and logging back in.
- Creating a task.
- Editing and completing task steps.
- Verifying coin and diamond rewards.
- Reloading the browser and verifying that data persists.

The repository also includes automated tests using Vitest and React Testing Library, covering frontend and backend behaviour.

---

## Getting Started

### Requirements

- Node.js 22 or newer.
- npm.
- A MongoDB Atlas database.
- An OpenRouter API key and configured model for AI-generated steps.

### 1. Clone the Repository

```bash
git clone https://github.com/TasniaRysa/Pikuuu-An-ADHD-Body-Doubling-Toolkit.git
cd Pikuuu-An-ADHD-Body-Doubling-Toolkit
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `backend/.env.example` to `backend/.env`.

Configure the following backend environment variables:

```env
MONGODB_URI=your_mongodb_atlas_connection_string
SESSION_SECRET=your_long_random_secret
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=your_openrouter_model
```

Use a private session secret of at least 32 characters.

Do not commit the `.env` file or expose backend credentials in frontend code.

### 4. Start the Backend

```bash
npm run dev:api
```

The Express API runs on port `3001`.

### 5. Start the Frontend

Open another terminal:

```bash
npm run dev
```

Vite normally serves the frontend at:

```text
http://localhost:5173
```

Create an account to access the authenticated Pinku workspace.

### 6. Check Database Connectivity

Open:

```text
http://localhost:3001/api/health
```

A successful response should indicate that the API is ready and MongoDB is connected.

### 7. Optional: Configure MongoDB Collections

From PowerShell, after configuring `MONGODB_URI`:

```powershell
mongosh "$env:MONGODB_URI" --file backend/setup-mongodb.js
```

This script creates or updates the collections, validators, and indexes.

---

## Testing

Run the automated test suite:

```bash
npm test
```

Build the frontend:

```bash
npm run build
```

The production frontend bundle is generated in the `dist/` directory.

### Manual End-to-End Verification

The following application workflows have also been manually tested:

| Test | Expected behaviour |
|---|---|
| Account registration | A new account is created and authenticated. |
| Logout and login | The user can end a session and authenticate again. |
| Task creation | A task is created and saved to MongoDB. |
| Step editing and completion | Tiny steps can be modified and completed. |
| Reward verification | Coins and diamonds update according to completion actions. |
| Browser reload | Previously saved account and task data remain available. |

The automated authentication tests use isolated test models. They do not, by themselves, establish that a live Atlas cluster is available.

---

## Current Limitations

- The consistency streak shown in the progress view is illustrative and is not persisted.
- Task ordering is deadline-based; the displayed manual priority is not yet used for automatic scheduling.
- Email verification and password reset are not implemented.
- Browser reminders require the application to be open at the scheduled time. Notifications while the browser is closed are not supported.
- OpenRouter availability and quotas depend on the configured model and provider.
- The compact navigation rail is part of the browser interface and does not remain open after the application is closed.

---

## Project Structure

```text
Pikuuu-An-ADHD-Body-Doubling-Toolkit/
│
├── .code0/
│   └── tasks/                 # Code0 development activity records
│
├── assets/                    # UI assets and previews
│
├── backend/
│   ├── models/                # Mongoose data models
│   ├── services/              # AI step generation and services
│   ├── setup-mongodb.js       # Database validators and indexes
│   ├── app.js                 # Express application and API routes
│   └── server.js              # Backend entry point
│
├── docs/
│   └── erd.md                 # Database ERD and documentation
│
├── src/
│   ├── components/            # React components
│   ├── App.jsx                # Main application
│   └── ...                    # Frontend modules and tests
│
├── package.json
├── vite.config.js
└── readme.md
```

---

## Project Status

Pinku is a functional full-stack MERN application with account authentication, persistent task management, focus-session records, recurring reminders, reward tracking, and AI-assisted task breakdown.

The project demonstrates the integration of frontend development, REST API design, database modelling, authentication, AI API integration, and application testing into one working system.

**Built with the goal of making starting a task a little easier, one tiny step at a time.**