# Pinku database ERD

Pinku uses MongoDB collections rather than SQL tables. IDs shown as `ObjectId`
are MongoDB document IDs or references to another collection.

```mermaid
erDiagram
    USERS ||--o{ TASKS : creates
    USERS ||--o{ LOGIN_SESSIONS : signs_in_with
    USERS ||--o{ FOCUS_SESSIONS : starts
    TASKS ||--o{ FOCUS_SESSIONS : tracks
    USERS ||--o{ NOTIFICATIONS : receives
    TASKS o|--o{ NOTIFICATIONS : relates_to
    USERS ||--o{ REWARDS : earns
    TASKS o|--o{ REWARDS : earned_for

    USERS {
        ObjectId _id PK
        string email UK
        string displayName
        string passwordHash
        int coinBalance
        int diamondBalance
        array dailyStartTimes
        string timezone
        date createdAt
        date updatedAt
    }
    LOGIN_SESSIONS {
        string _id PK
        string sessionData
        date expires
    }
    TASKS {
        ObjectId _id PK
        ObjectId userId FK
        string title
        string priority
        int priorityStars
        date deadline
        int estimatedMinutes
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
        int estimatedMinutes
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
        date createdAt
    }
    REWARDS {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId taskId FK
        string type
        int amount
        string reason
        date earnedAt
    }
```

The backend stores `passwordHash`, never the user's plaintext password. Emails
are trimmed and lowercased before the unique index is applied. Login sessions
are stored separately in the `sessions` collection by the server-side session
store; the session payload contains the user's ID and expires automatically.
That collection is managed by the session store, not `setup-mongodb.js`.

`tasks.steps` is an array of `{ title, completed, completedAt }` subdocuments.
Task priority is stored as 1–5 stars (new tasks default to 3); legacy `High`,
`Normal`, and `Low` priorities display as 5, 3, and 1 stars respectively.
Unfinished tasks sort by star count first, then by nearest deadline; completed
tasks remain after unfinished tasks.
The user's balances are convenient totals; `rewards` is the auditable ledger
of coin and diamond awards. A focus session records when a timer started, the
estimated timer duration, and its optional end time. Deadlines and notification
schedule/read times are optional.

`users.dailyStartTimes` stores up to eight unique recurring wall-clock times in
`HH:mm` format; `users.timezone` stores the IANA timezone used to interpret
them. The authenticated `/api/preferences` endpoint reads and updates these
settings. When the browser app is open at one of those times, it can show a
browser reminder and persist an in-app notification. These reminders do not
start a focus timer. Browser notifications require permission, and delivery
while the site is closed is not implemented.

Run `mongosh "$env:MONGODB_URI" --file backend/setup-mongodb.js` in PowerShell
after setting `MONGODB_URI` to the connection string for your Atlas cluster.
The script pings the connected database, creates the collections with
validators and indexes, and reports which database it configured.

To check Atlas connectivity without changing data, run:

```powershell
mongosh "$env:MONGODB_URI" --eval "db.runCommand({ ping: 1 })"
```

A successful response contains `ok: 1`. If it fails, confirm the Atlas
database user's username/password, that your current IP is allowed under
**Network Access**, and that `MONGODB_URI` points to the intended cluster and
database. Do not commit the URI or share it; it contains credentials.

MongoDB creates collections on first write by default; the setup script
explicitly creates them so their validators and indexes are ready before app
data is added.
