# Pinku — An ADHD Body-Doubling Toolkit

**Big things begin with one tiny step.**

Pinku is a full-stack productivity and body-doubling application designed to make task initiation and follow-through more manageable. It combines a focused workspace, an interactive companion, AI-assisted task breakdown, recurring routines, long-term goal planning, and a reward system.

Instead of treating a task as one large activity, Pinku helps users divide it into smaller actions, focus on the next step, and track progress over time.

**Repository:** https://github.com/TasniaRysa/Pikuuu-An-ADHD-Body-Doubling-Toolkit
**Live link:** 

---

## 1. Identified Problem and Solution

### The Problem

A task can become difficult to start when it is vague, large, or consists of multiple actions. Traditional to-do lists mainly record what needs to be done, but do not necessarily help users determine where to start or how to maintain focus.

This creates a gap between knowing that something needs to be done and actually beginning it.

Long-term goals introduce another challenge: they need to be translated into realistic daily and weekly actions.

### How Pinku Solves It

Pinku turns task management into a guided, step-by-step workflow.

- **Task decomposition:** Break large tasks into smaller, actionable steps.
- **Body doubling:** Keep an interactive companion visible while working.
- **Focused execution:** Use a task-linked countdown timer and focus-session tracking.
- **Long-term planning:** Convert goals into checkpoints and recurring daily tasks.
- **Progress tracking:** Earn coins, diamonds, and crests while reviewing completed tasks.
- **User control:** Review, edit, or replace AI-generated steps with manual instructions.

Pinku is a productivity tool, not a medical or therapeutic product.

---

## 2. Core Features and User Workflow

### 2.1 Account Management

- User registration and login.
- Secure password hashing using Argon2id.
- Server-side session management with MongoDB.
- Protected application routes.
- User-specific task, reminder, preference, and reward data.
- First-login feature tour.

### 2.2 Work with Pinku

- Dedicated workspace for the currently selected task.
- Current tiny step displayed alongside Pinku.
- Countdown focus timer.
- Start, pause, resume, and extend timer functionality.
- Switch between tasks without automatically starting the timer.
- Companion messages during focus sessions.

### 2.3 Task Management

- Create, edit, and delete tasks.
- Set estimated duration and deadlines.
- Assign priority using a 1–5 star system.
- View active and completed tasks.
- Sort unfinished tasks by priority and deadline.
- Persist tasks in MongoDB.

### 2.4 AI-Assisted Task Breakdown

Pinku uses OpenRouter to generate small, actionable task steps.

The AI generation workflow:

1. Receives the task title and estimated duration.
2. Sends a structured prompt to the configured OpenRouter model.
3. Requests steps grouped into three conceptual stages:
   - Start
   - Action
   - Test
4. Parses and validates the generated response.
5. Displays a preview before saving.
6. Allows users to edit or replace the generated steps.

Users can also create their own manual breakdown without relying on AI.

### 2.5 Long-Term Goal Planning

- Create long-term goals with deadlines.
- Generate clarification questions using AI.
- Provide answers to help customise the goal plan.
- Generate deadline-based checkpoints.
- Support once-only, daily, and weekly checkpoints.
- Edit checkpoint titles and recurrence types.
- Approve plans and synchronise due items with daily tasks.
- Track count-based and day-based goal progress.
- Break long-goal tasks into smaller steps.
- Receive completion rewards.

### 2.6 Daily Tasks and Reminders

- Create reusable daily task definitions.
- Generate daily task occurrences.
- Configure multiple recurring reminder times.
- Store the user's timezone.
- Display in-app reminders.
- Send browser notifications when permission is granted.
- Persist notification records in MongoDB.

### 2.7 Reward Economy

Pinku uses a reward system to make task progress visible.

| User action | Reward |
|---|---|
| Complete a tiny step | 1 coin |
| Skip a tiny step | 1 coin |
| Complete an entire task | 1 diamond, plus rewards for remaining unfinished steps |
| Complete a long-term goal | 100 diamonds and the configured goal reward |

Reward balances are stored in the user document, while the rewards collection maintains reward history.

### 2.8 Reward Animations

- Animated coin, diamond, and treasure-crest assets.
- Reward animations travel from the action location toward the Rewards/Stats navigation area.
- Floating companion reward pop-ups.
- Visual feedback for completing tasks and long-term goals.

### 2.9 Floating Body-Doubling Companion

Pinku can remain accessible in a compact floating interface while users work.

Features include:

- Draggable floating task bar.
- Current task and step visibility.
- Timer controls.
- Complete or skip individual steps.
- Complete or skip tasks.
- Companion messages.
- Coin and diamond reward pop-ups.
- Browser Document Picture-in-Picture support where available.
- Electron desktop integration with an always-on-top companion window.

---

## 3. Technologies Used

| Category | Technologies |
|---|---|
| Frontend | React 18, JavaScript, React Router |
| Development and Build | Vite |
| UI and Styling | CSS, Lucide React, SVG |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | express-session, connect-mongo, Argon2id |
| AI Integration | OpenRouter Chat Completions API |
| Security | Helmet, express-rate-limit, origin validation |
| Desktop Integration | Electron |
| Animation | Web Animations API, CSS animations |
| Testing | Vitest, React Testing Library, jsdom |
| Asset Processing | Sharp |

---

## 4. Application Architecture

Pinku follows a client-server architecture.

The React frontend manages the user interface and interaction state. The Express backend handles authentication, validation, application logic, AI integrations, and database operations. MongoDB stores persistent user and application data.

### 4.1 Architecture Diagram

```mermaid
flowchart TD
    USER["User"] --> FRONTEND

    subgraph FRONTEND["Frontend — React + Vite"]
        ROUTES["React Router"]
        AUTH_UI["Authentication"]
        APP["Protected Workspace"]
        TASK_UI["Tasks and Tiny Steps"]
        GOAL_UI["Long-Term Goals"]
        DAILY_UI["Daily Tasks and Reminders"]
        TIMER_UI["Focus Timer and Sessions"]
        REWARD_UI["Rewards and Stats"]
        FLOAT["Pinku Floating Companion"]
        ANIMATION["Reward Flight Animation"]

        ROUTES --> AUTH_UI
        ROUTES --> APP
        APP --> TASK_UI
        APP --> GOAL_UI
        APP --> DAILY_UI
        APP --> TIMER_UI
        APP --> REWARD_UI
        APP --> FLOAT
        APP --> ANIMATION
    end

    APP <-->|"HTTP / JSON + Session Cookie"| API

    subgraph BACKEND["Backend — Node.js + Express"]
        API["Express REST API"]
        MIDDLEWARE["Authentication Middleware<br/>Session · Validation · Rate Limiting"]
        AUTH["Authentication Routes"]
        TASKS["Task and Step Operations"]
        DAILY["Daily Task Operations"]
        FOCUS["Focus Session Operations"]
        GOALS["Long-Goal Service"]
        NOTIFICATIONS["Notification and Preferences"]
        REWARDS["Reward and Stats Operations"]
        STEP_AI["AI Task-Step Generator"]
        GOAL_AI["AI Goal Planner"]

        API --> MIDDLEWARE
        MIDDLEWARE --> AUTH
        MIDDLEWARE --> TASKS
        MIDDLEWARE --> DAILY
        MIDDLEWARE --> FOCUS
        MIDDLEWARE --> GOALS
        MIDDLEWARE --> NOTIFICATIONS
        MIDDLEWARE --> REWARDS

        TASKS --> STEP_AI
        GOALS --> GOAL_AI
    end

    AUTH --> DB
    TASKS --> DB
    DAILY --> DB
    FOCUS --> DB
    GOALS --> DB
    NOTIFICATIONS --> DB
    REWARDS --> DB

    DB[("MongoDB Atlas<br/>Mongoose Models")]

    STEP_AI <-->|"Chat Completions API"| OPENROUTER
    GOAL_AI <-->|"Chat Completions API"| OPENROUTER

    OPENROUTER["OpenRouter API"]

    FLOAT -.-> ELECTRON["Electron Desktop Shell<br/>Always-on-Top Companion"]
```

### 4.2 Application Workflow

1. The user registers or logs in through the React authentication interface.
2. Express validates the request and establishes a server-side session.
3. The browser receives an HttpOnly session cookie.
4. Protected routes verify the session before allowing access.
5. The frontend loads the authenticated user's tasks, rewards, preferences, notifications, and daily tasks.
6. User actions are processed through the corresponding Express API routes.
7. AI-dependent operations communicate with OpenRouter through the backend.
8. AI responses are parsed and validated before being saved.
9. Mongoose handles database operations in MongoDB Atlas.
10. The frontend updates the interface and triggers relevant feedback, including reward animations.

### 4.3 Important Frontend Modules

| File | Responsibility |
|---|---|
| `src/main.jsx` | React entry point and routing |
| `src/AuthPage.jsx` | Registration and login |
| `src/ProtectedApp.jsx` | Session verification and protected access |
| `src/App.jsx` | Main workspace, tasks, timer, navigation, reminders, rewards |
| `src/TaskSteps.jsx` | Tiny-step editing and completion |
| `src/LongGoalBreakdown.jsx` | Long-goal task breakdown |
| `src/longGoals.jsx` | Long-term goal planning and checkpoints |
| `src/PinkuBar.jsx` | Floating companion and reward pop-ups |
| `src/PinkuFace.jsx` | Pinku mascot |
| `src/rewardFlight.js` | Coin, diamond, and crest animations |
| `src/styles.css` | Application styling and CSS animations |

### 4.4 Important Backend Modules

| File | Responsibility |
|---|---|
| `backend/server.js` | Environment configuration, MongoDB connection, session store, server startup |
| `backend/app.js` | Express application, middleware, API routes, validation |
| `backend/services/step-generator.js` | AI task-step generation and response validation |
| `backend/long-goals.js` | Long-goal planning, checkpoints, synchronisation, and rewards |
| `backend/models/` | Mongoose database models |
| `backend/setup-mongodb.js` | Database validators and indexes |

---

## 5. Database Design

Pinku uses MongoDB document collections with Mongoose schemas.

Task steps are embedded within their parent task document. Long-term goal checkpoints are embedded within their parent goal document.

### 5.1 Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ TASKS : owns
    USERS ||--o{ DAILY_TASKS : defines
    DAILY_TASKS ||--o{ TASKS : creates_occurrences
    USERS ||--o{ FOCUS_SESSIONS : starts
    TASKS ||--o{ FOCUS_SESSIONS : tracks
    USERS ||--o{ NOTIFICATIONS : receives
    TASKS o|--o{ NOTIFICATIONS : relates_to
    USERS ||--o{ REWARDS : earns
    TASKS o|--o{ REWARDS : generates
    USERS ||--o{ LONG_GOALS : creates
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
    }

    TASKS {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId dailyTaskId FK
        string title
        number priorityStars
        date deadline
        number estimatedMinutes
        array steps
        boolean completed
        date completedAt
    }

    DAILY_TASKS {
        ObjectId _id PK
        ObjectId userId FK
        string title
    }

    FOCUS_SESSIONS {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId taskId FK
        date startedAt
        date endedAt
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

    LONG_GOALS {
        ObjectId _id PK
        ObjectId userId FK
        string title
        string deadline
        array questions
        array answers
        array checkpoints
        boolean approved
        boolean completed
        object reward
    }

    LOGIN_SESSIONS {
        string _id PK
        string sessionData
        date expires
    }
```

### 5.2 Collection Responsibilities

| Collection | Responsibility |
|---|---|
| `users` | Account details, password hash, reward balances, preferences, and timezone |
| `tasks` | Tasks, priority, deadlines, completion state, and embedded steps |
| `dailyTasks` | Reusable daily task definitions |
| `focus_sessions` | Focus timer session records |
| `notifications` | Reminder and timer notifications |
| `rewards` | Coin, diamond, and crest reward history |
| `longgoals` | Long-term goals, answers, checkpoints, and completion status |
| `sessions` | Server-side authentication sessions managed by connect-mongo |

The detailed database documentation is available in `docs/erd.md`.

---

## 6. Setup and Installation

### Requirements

- Node.js 22 or newer
- npm
- MongoDB Atlas database or another MongoDB deployment
- OpenRouter API key and configured model

### Step 1: Clone the Repository

```bash
git clone https://github.com/TasniaRysa/Pikuuu-An-ADHD-Body-Doubling-Toolkit.git

cd Pikuuu-An-ADHD-Body-Doubling-Toolkit
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Environment Variables

Copy `backend/.env.example` to `backend/.env`.

Configure the following:

```env
MONGODB_URI=your_mongodb_connection_string

SESSION_SECRET=your_random_secret_at_least_32_characters

APP_ORIGIN=http://localhost:5173

PORT=3001

OPENROUTER_API_KEY=your_openrouter_api_key

OPENROUTER_MODEL=your_openrouter_model_slug
```

**Important:**

- Keep API credentials in the backend environment.
- Never expose the OpenRouter key in frontend code.
- Do not commit your `.env` file.
- Use a private session secret of at least 32 characters.

AI-dependent features require a configured OpenRouter key and model.

### Step 4: Optional MongoDB Setup

After configuring `MONGODB_URI`, run:

```powershell
mongosh "$env:MONGODB_URI" --file backend/setup-mongodb.js
```

This prepares the database collections, validators, and indexes.

---

## 7. Running the Application

### Start the Backend

Open a terminal:

```bash
npm run dev:api
```

The Express backend runs on:

```text
http://localhost:3001
```

### Start the Frontend

Open another terminal:

```bash
npm run dev
```

Vite normally serves the frontend at:

```text
http://localhost:5173
```

The Vite development server proxies `/api` requests to the Express backend.

Create an account or log in to access the Pinku workspace.

### Check Backend Health

Visit:

```text
http://localhost:3001/api/health
```

A successful response indicates that the API is ready and MongoDB is connected.

### Optional: Run the Electron Desktop Shell

With the frontend and backend running:

```bash
npm run desktop
```

The Electron shell loads the local application and provides a separate always-on-top Pinku companion window.

The repository currently includes the Electron runtime entry point. Packaged installers and an automated release pipeline are not configured in the package scripts.

---

## 8. Screenshots and Demonstration

**GitHub Repository:**

https://github.com/TasniaRysa/Pikuuu-An-ADHD-Body-Doubling-Toolkit

Screenshots and a hosted application demonstration can be added here.

Recommended screenshots:

1. Sign-up and login interface.
2. Work with Pinku workspace.
3. Task list and tiny-step breakdown.
4. AI-generated task preview.
5. Long-term goal planning.
6. Floating companion and reward animation.
7. Stats and rewards view.

A short demonstration video should ideally show:

- Creating an account.
- Creating a task.
- Generating or manually adding tiny steps.
- Starting a focus session.
- Completing a tiny step.
- Receiving a coin or diamond animation.
- Creating a long-term goal.
- Reloading the application and verifying persistence.

---

## 9. AI Development Experience — Code0

Code0 was used as an implementation assistant through its VS Code extension during Pinku's development.

It supported implementation, debugging, code organisation, and iterative improvements across the frontend and backend.

**The product planning and technical direction were defined by me.**

I independently instructed and defined:

- Product requirements and feature scope.
- Application workflows and expected behaviour.
- System architecture.
- Database architecture and schema design.
- API requirements and feature interactions.
- Implementation priorities.

Code0 implemented the instructed tasks based on those specifications. It did not independently originate the product plan, architecture, or database design.

### Selected Code0 Development Tasks

| Task | How Code0 Was Used |
|---|---|
| 1. Pinku Workspace and Navigation | Implemented the specified body-doubling workspace, task list, navigation, timer, and progress views. |
| 2. Database Architecture and Connection | Implemented the instructed MongoDB schemas, Mongoose models, indexes, database setup, and connection logic based on my database design. |
| 3. Authentication and Protected Routes | Implemented registration, login, password hashing, server-side sessions, protected routes, and user-specific data access. |
| 4. AI Task Breakdown | Implemented OpenRouter integration, structured generation prompts, response parsing, validation, and error handling according to the defined workflow. |
| 5. Long-Term Goals and Reward System | Implemented goal planning, checkpoint workflows, daily task synchronisation, reward records, and reward animation components. |

The repository includes Code0 development task records in:

```text
.code0/tasks/
```

Code0 was used as a development assistant, not as a replacement for technical planning, testing, or verification.

---

## 10. Testing and Debugging

Pinku underwent repeated manual testing and automated testing throughout development.

All implemented features were manually exercised approximately **5–10 times per feature or workflow**, with UI improvements, backend corrections, and debugging iterations performed during development.

API responses and application behaviour were also validated through automated test cases and `npm test`.

### 10.1 Testing Summary

| Feature | Testing Scope | Result |
|---|---|---|
| Authentication | Registration, login, logout, invalid credentials, sessions, protected routes | **Passed** |
| Feature Tour | First-login display, navigation, and completion persistence | **Passed** |
| Task Management | Create, edit, delete, prioritise, sort, and persist tasks | **Passed** |
| Tiny Steps | Preview, add, edit, delete, replace, skip, complete, preserve completed steps | **Passed** |
| AI Task Breakdown | Valid JSON, structured steps, malformed output, missing API configuration, network errors, rate limits | **Passed** |
| Focus Timer | Start, pause, resume, extend, task switching, session handling | **Passed** |
| Daily Tasks | Create reusable tasks, generate daily occurrences, remove definitions | **Passed** |
| Reminders | Multiple reminder times, timezone handling, notification persistence | **Passed** |
| Long-Term Goals | AI planning, checkpoint management, progress tracking, completion rewards | **Passed** |
| Reward Economy | Coin, diamond, and crest reward calculations and records | **Passed** |
| Reward Animations | Coin/diamond/crest flight animations and floating reward feedback | **Passed** |
| Statistics | Weekly task completion and reward data | **Passed** |
| Floating Companion | Floating controls, timer actions, reward pop-ups, return-to-app behaviour | **Passed** |
| API Validation | Request validation, success/error responses, user scoping, AI response validation | **Passed** |
| Data Persistence | Login, task creation, editing, completion, reward verification, browser reload | **Passed** |

### 10.2 Automated Test Suite

The project uses Vitest and React Testing Library.

Run the tests:

```bash
npm test
```

Build the frontend:

```bash
npm run build
```

Important test files include:

```text
src/App.test.jsx
src/App.persistence.test.jsx
src/AuthPage.test.jsx
src/ProtectedApp.test.jsx
src/PinkuBar.test.jsx
src/TaskSteps.test.jsx
src/LongGoalBreakdown.test.jsx
src/rewardFlight.test.jsx

backend/app.test.js
backend/task-steps.test.js
backend/services/step-generator.test.js
```

Backend tests use isolated models and mocks where appropriate to validate API behaviour and external AI responses.

Passing automated tests does not independently guarantee that a live MongoDB deployment or external OpenRouter service is available.

---

## 11. Known Limitations

### OpenRouter Free-Tier Dependency

AI-driven task breakdown and long-term goal planning depend on OpenRouter and the free-tier model configured through `OPENROUTER_MODEL`.

The actual model and provider selected by OpenRouter may vary in availability, performance, and usage limits.

Unexpected behaviour may include:

- Longer response times.
- Rate limiting (HTTP 429).
- Daily or other usage limits being exceeded.
- Incomplete or malformed AI-generated responses.
- Temporary provider or network unavailability.

Pinku validates AI responses and reports generation errors instead of treating invalid responses as successful results.

Users can still manually create or edit task steps and checkpoint items when AI generation is unavailable.

### Other Limitations

- Browser reminders are checked while the application is open.
- Notifications require browser permission.
- Background push notifications when the browser is closed are not implemented.
- Email verification and password-reset workflows are not implemented.
- The Electron desktop runtime is present, but packaged installers and automated release workflows are not configured.
- Hosted demo and screenshot links still need to be added.

---

## 12. Project Structure

```text
Pikuuu-An-ADHD-Body-Doubling-Toolkit/
│
├── .code0/
│   └── tasks/                    # Code0 development task records
│
├── assets/                       # Mascot and reward assets
│
├── backend/
│   ├── models/                   # Mongoose database models
│   ├── services/                 # AI task-step generation
│   ├── app.js                    # Express application and REST API
│   ├── long-goals.js             # Long-term goal logic
│   ├── server.js                 # Backend entry point
│   ├── setup-mongodb.js          # Database validators and indexes
│   └── *.test.js                 # Backend tests
│
├── docs/
│   └── erd.md                    # Database ERD documentation
│
├── scripts/
│   └── optimize-reward-assets.js # Reward asset optimisation
│
├── src/
│   ├── App.jsx                   # Main application workspace
│   ├── AuthPage.jsx              # Authentication interface
│   ├── ProtectedApp.jsx          # Protected application entry
│   ├── PinkuBar.jsx              # Floating companion
│   ├── PinkuFace.jsx             # Mascot component
│   ├── TaskSteps.jsx             # Tiny-step management
│   ├── LongGoalBreakdown.jsx     # Long-goal task breakdown
│   ├── longGoals.jsx             # Long-term goal interface
│   ├── rewardFlight.js            # Reward animations
│   ├── styles.css                # Application styling
│   └── *.test.jsx                # Frontend tests
│
├── electron.cjs                  # Electron desktop shell
├── package.json
├── vite.config.js
└── readme.md
```

---

## Project Status

Pinku is a functional full-stack MERN application with:

- Account authentication.
- Persistent task management.
- AI-assisted task breakdown.
- Focus sessions and timer controls.
- Recurring daily tasks and reminders.
- Long-term goal planning.
- Coin, diamond, and crest reward tracking.
- Animated reward feedback.
- Weekly progress statistics.
- Floating body-doubling companion.
- Electron desktop integration.

The project combines frontend engineering, REST API development, database modelling, authentication, AI API integration, desktop integration, and automated testing into one application.

**Pinku — One tiny step at a time.**