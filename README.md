# HelpDesk – Smart Support Ticket Management System

A full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) centralized support ticket management platform with role-based access control (RBAC), separate relational MongoDB collections, conversation & audit timelines, internal staff notes, analytics dashboards, and automated API/RBAC tests.

---

## 1. Project Overview

HelpDesk provides a unified workflow for organizations to receive, triage, assign, track, and resolve support requests:

- **Users** raise support tickets, track live status, reply to support agents, edit open tickets, and confirm closure once resolved.
- **Support Agents** view their assigned queue and unassigned tickets, self-accept unassigned tickets, update status/priority, post public replies, and add **internal staff notes** hidden from requesters.
- **Administrators** monitor the full support operation via an analytics dashboard, assign/reassign tickets, archive or permanently delete tickets, and manage user/agent accounts and roles.

---

## 2. The Practical Problem This App Solves

In most growing teams, help requests show up everywhere—emails, Slack/WhatsApp messages, hallway conversations, and random spreadsheets. It usually starts fine when there are five requests a week, and then falls apart fast:

- Someone asks *"Did anyone fix that billing error from Tuesday?"* and nobody knows who actually owns it.
- Urgent outages sit buried right next to minor feature ideas because nothing tracks priority.
- Requesters keep pinging the team just to ask *"Any update on this?"* because they can't see progress.
- Support staff end up creating side chats to debug issues so they don't accidentally share half-baked guesses or internal notes with the person who raised the issue.
- Managers have no simple way to tell which topics keep breaking, how quickly the team responds, or whether one agent is overloaded while another has spare capacity.

**HelpDesk fixes that day-to-day chaos** by giving everyone one quiet, organized place to talk about an issue from the moment it's reported until it's closed—with a clear owner, clear priority, a full history of what happened, and separate privacy for staff-only notes.

---

## 3. Core Features & User Workflows

### What the App Gives You

- **Real Accounts & Role-Based Security**: Sign up, sign in, and log out safely with hashed passwords (`bcrypt`), JWT authentication, Zod input validation, and strict server-side role checks (`user`, `agent`, `admin`). Trying to open `/admin` or call an admin API as a regular user simply won't work.
- **Full Support Ticket Lifecycle**: Every ticket gets a readable sequential ID (`HD-1001`, `HD-1002`, …), title, detailed description, category, priority (`Low` → `Critical`), status (`Open` → `In Progress` → `Resolved` → `Closed`), requester, assignee, and timestamps.
- **One Timeline for Everything**: Comments and system events live in separate MongoDB collections and come together as a clean chronological feed—showing who created the ticket, who took ownership, when the status changed, and every reply in order.
- **Private Internal Staff Notes**: Agents and admins can flip a toggle to leave debugging notes that stay completely invisible to regular users (both in the UI and stripped at the API level).
- **Fast Search, Filters, Sorting & Pagination**: Find tickets by ID prefix (`#HD-1001`), keywords, status, priority, category, or queue scope, sorted accurately by severity, workflow stage, or date.
- **Live Dashboards & Response Tracking**: Tailored dashboards with `recharts` visualizations, dark/light mode, average first-response time, and average resolution time—all calculated straight from MongoDB Atlas with zero mocked data.
- **Admin Controls & Safety Rails**: Create staff accounts, promote/demote roles, activate/deactivate users (with built-in guards so an admin can't accidentally lock themselves out or remove the last active admin), archive/restore tickets, and permanently delete tickets with clean modal confirmations.

### How Each Person Actually Uses HelpDesk

1. **A User (Employee or Customer)**
   - Registers at `/register` (always starts as a standard `user`) and lands on their personal **Dashboard** (`/dashboard`), which shows how many tickets are open, in progress, or resolved.
   - Clicks **New Ticket** (`/tickets/new`), picks a category and priority, explains what went wrong, and submits—getting a trackable ticket like `#HD-1001` right away.
   - Checks back anytime on **My Tickets** (`/tickets`) or opens the ticket to read agent replies, share extra details, or edit their ticket while it's still open.
   - Once the team marks the ticket **Resolved**, the user sees a friendly banner asking them to either **Close Ticket** (problem solved!) or **Reopen** it if something is still broken.

2. **A Support Agent**
   - Signs in and opens the **Agent Workspace** (`/agent`), split cleanly between **Assigned to Me** and the **Unassigned Queue**.
   - Clicks **Accept** on an unassigned request to take ownership (so two agents never duplicate work or step on each other's toes).
   - Opens the ticket, updates priority if needed, switches status to **In Progress**, writes a **Public Reply** to keep the user informed, and leaves a yellow-tinted **Internal Note** for teammates if they need to share logs or escalate something privately.
   - Marks the ticket **Resolved** once the fix is confirmed.

3. **An Administrator**
   - Signs in and lands on **Admin Analytics** (`/admin`) to get an honest pulse check: total users, agents, open vs. resolved tickets, 7-day volume trend, category breakdown, average response/resolution times, and each agent's current workload.
   - Spots waiting requests in the **Unassigned Tickets — Quick Assign** panel and routes them to an available agent with a single dropdown.
   - Opens **Users & Agents** (`/admin/users`) to add new staff accounts, adjust roles, or deactivate accounts when someone leaves (deactivated users lose access immediately on the server).
   - Archives old clutter or permanently deletes invalid tickets when needed (which also cleans up their linked comments and activity logs).

---

## 4. User Roles

| Role | Responsibilities | Permissions |
| --- | --- | --- |
| **User** (`user`) | Create tickets, track status, communicate | View/edit own open tickets, post public replies, confirm close/reopen on own resolved tickets. Blocked from other users' tickets, internal notes, agent routes, and admin APIs. |
| **Support Agent** (`agent`) | Work assigned tickets, accept unassigned tickets, resolve issues | View assigned & unassigned tickets, self-accept unassigned tickets, edit/update priority & status on assigned tickets, post public replies and internal staff notes. Blocked from admin analytics and user management. |
| **Admin** (`admin`) | Oversee entire workflow, staff, and analytics | Full visibility across all tickets (including archived), assign/reassign to active agents or admins, archive/restore/delete tickets, view analytics, and create/update user & agent accounts. |

---

## 5. Technology Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Database | **MongoDB Atlas** + **Mongoose** | Relational collections, schemas, validation, indexes, aggregations |
| Backend | **Node.js** + **Express.js** | Stateless REST API architecture |
| Auth & Security | **JWT**, **bcrypt**, **helmet**, **cors** | Token auth, salted password hashing, security headers, origin policy |
| Validation & Logging | **zod**, **morgan** | Request body/query validation and HTTP request logging |
| Frontend | **React 18**, **Vite**, **React Router v7** | Fast SPA with protected role-based routing |
| Styling & Icons | **Tailwind CSS v4**, **react-icons** | Responsive UI, dark/light themes, crisp iconography |
| Data Viz & HTTP | **recharts**, **Axios** | Interactive dashboard charts and API client with auth interceptors |
| Testing | **Vitest**, **Supertest**, **mongodb-memory-server** | Automated integration, persistence, and RBAC test suite |

---

## 6. Application Architecture

```mermaid
flowchart LR
    Client["React SPA (Vite + Tailwind + Recharts)"]
    API["Express.js REST API"]
    MW["Middleware: Helmet, CORS, JWT Auth, RBAC, Zod Validation"]
    Ctrl["Controllers: Auth, Tickets, Dashboard, Admin"]
    Models["Mongoose Models: User, Ticket, Comment, ActivityLog, Counter"]
    DB[("MongoDB Atlas")]

    Client -->|"Axios + Bearer JWT"| API
    API --> MW --> Ctrl --> Models --> DB
```

### Folder Structure

```text
helpdesk-mern-support-system/
├── package.json                 # Convenience root scripts
├── .gitignore
├── README.md
├── client/                      # React + Vite frontend (deploy to Vercel)
│   ├── .env.example
│   ├── vercel.json              # SPA rewrite rule for client-side routes
│   ├── vite.config.js
│   └── src/
│       ├── api/client.js        # Axios instance + Bearer JWT & 401 interceptors
│       ├── context/             # AuthContext, ThemeContext, ToastContext
│       ├── components/
│       │   ├── charts/          # Recharts donut, bar, trend, category charts
│       │   ├── layout/          # AppLayout sidebar/header & ProtectedRoute
│       │   ├── tickets/         # UnifiedTimeline & TicketMetaSidebar
│       │   └── ui/              # Avatar, Badges, StatCard, Pagination, ConfirmModal, ErrorBoundary
│       ├── pages/               # Login, Register, Dashboards, Tickets, Detail, Admin
│       └── utils/               # Constants and date/format helpers
└── server/                      # Express + Mongoose API (deploy to Render)
    ├── .env.example
    ├── src/
    │   ├── config/              # env.js & db.js
    │   ├── models/              # User, Ticket, Comment, ActivityLog, Counter
    │   ├── middleware/          # auth.js, validate.js, errorHandler.js
    │   ├── validators/          # Zod schemas
    │   ├── controllers/         # auth, ticket, dashboard, admin
    │   ├── routes/              # authRoutes, ticketRoutes, dashboardRoutes, adminRoutes
    │   ├── utils/               # ApiError, asyncHandler, constants, helpers, token, activityLogger
    │   ├── app.js               # Express app factory
    │   ├── server.js            # Production entrypoint
    │   └── createAdmin.js       # CLI helper to create/promote a real admin account
    └── tests/
        └── api.test.js          # Automated API & RBAC test suite
```

---

## 7. Database Design & Optimization

Four primary MongoDB collections linked with `ObjectId` references (plus a small `counters` collection for atomic sequential `HD-XXXX` ticket IDs):

1. **`users`**: `{ name, email (unique, lowercase), password (select: false, bcrypt), role ('user'|'agent'|'admin'), isActive, avatarColor, createdAt, updatedAt }`
   - Indexes: `email_1` (unique), `role_1_isActive_1_name_1` (ESR compound for agent dropdowns & role filters), `createdAt_-1`.
2. **`tickets`**: `{ ticketNumber (unique), title, description, category, priority, priorityRank, status, statusRank, createdBy -> User, assignedTo -> User | null, isArchived, publicCommentCount, internalNoteCount, firstResponseAt, resolvedAt, closedAt, createdAt, updatedAt }`
   - Indexes (ESR, zero redundant single-field duplicates): `ticketNumber_1` (unique), `isArchived_1_createdAt_-1`, `isArchived_1_createdBy_1_updatedAt_-1`, `isArchived_1_assignedTo_1_status_1_priorityRank_-1_updatedAt_-1`, `isArchived_1_status_1_priorityRank_-1_createdAt_-1`, `isArchived_1_category_1_createdAt_-1`, compact partial index `resolvedAt_1` (`$type: "date"`), and weighted text index `ticket_text_search` (`ticketNumber: 10`, `title: 5`, `description: 1`).
3. **`comments`**: `{ ticketId -> Ticket, userId -> User, message, isInternal, createdAt, updatedAt }`
   - Index: `ticketId_1_isInternal_1_createdAt_1` (covers both staff and user chronological timelines).
4. **`activitylogs`**: `{ ticketId -> Ticket, performedBy -> User, action, field?, oldValue?, newValue?, details, isInternal, createdAt }`
   - Indexes: `ticketId_1_isInternal_1_createdAt_1`, `createdAt_-1`.
5. **`counters`**: Atomic sequence document (`_id: "ticket"`) ensuring collision-free `HD-1001`, `HD-1002`, ... ticket numbers.

### Storage & Query Optimizations
- **Lean BSON documents**: `versionKey: false` removes `__v` overhead on every document; optional fields (`field`, `oldValue`, `newValue`, `firstResponseAt`, `resolvedAt`, `closedAt`) use `undefined` instead of `null` so omitted fields consume zero bytes and partial indexes stay tiny.
- **Denormalized atomic comment counters**: `publicCommentCount` and `internalNoteCount` are incremented atomically via `$inc` on reply creation, eliminating `Comment.aggregate()` / `countDocuments()` round-trips on ticket listings and details while keeping internal note counts hidden from standard users.
- **Single-pass `$facet` analytics**: Admin and dashboard summary endpoints consolidate multiple counts, status/priority/category breakdowns, SLA averages, and agent workload aggregations into a single MongoDB `$facet` scan per collection.
- **Tight projections & `.lean()`**: Ticket list and queue responses exclude the large `description` field (`-description`), and read paths use `.lean()` to skip Mongoose document hydration.
- **Bounded `$in` lookups & bulk writes**: Dashboard recent-activity queries cap ticket ID lookups to the 25 most recently updated tickets and multi-field ticket edits batch `ActivityLog.insertMany()` into one write.
- **Connection pooling & wire compression**: `connectDB()` configures `maxPoolSize: 20`, `minPoolSize: 2`, `maxIdleTimeMS: 60000`, `zlib` wire compression (`compressors: ['zlib']`), and `dbName` defaulting to `helpdesk` when omitted from `MONGODB_URI`.
- **Index-accelerated ticket ID search**: Queries matching `#HD-…` use an anchored prefix match against the unique `ticketNumber_1` index.

---

## 8. API Documentation

Base URL: `http://localhost:5000/api` (or your deployed Render URL). Protected routes require `Authorization: Bearer <token>`.

### Health & Authentication
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & MongoDB connection health check |
| `POST` | `/api/auth/register` | Public | Register a new account (always assigned `role: "user"`) |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT + sanitized profile |
| `POST` | `/api/auth/logout` | Public | Stateless logout confirmation |
| `GET` | `/api/auth/me` | Protected | Return current authenticated user from MongoDB |

### Tickets, Comments & Activity
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/tickets` | Protected (scoped) | Paginated tickets with `search`, `status`, `priority`, `category`, `scope`, `includeArchived`, `sortBy`, `sortOrder`, `page`, `limit` |
| `POST` | `/api/tickets` | Protected | Create ticket (`createdBy` derived from JWT) |
| `GET` | `/api/tickets/:id` | Protected (RBAC) | Ticket details + filtered activity logs + comment count |
| `PATCH` | `/api/tickets/:id` | Protected (RBAC) | Edit permitted fields based on role & ownership |
| `DELETE` | `/api/tickets/:id` | Admin only | Permanently delete ticket, comments & activity logs |
| `PATCH` | `/api/tickets/:id/assign` | Agent / Admin | Admin assigns/unassigns; Agent self-accepts unassigned ticket |
| `PATCH` | `/api/tickets/:id/status` | Protected (RBAC) | Update ticket status (owner may close/reopen once Resolved) |
| `PATCH` | `/api/tickets/:id/archive` | Admin only | Toggle ticket archive status |
| `GET` | `/api/tickets/:id/comments` | Protected (RBAC) | Fetch conversation comments (internal notes stripped for users) |
| `POST` | `/api/tickets/:id/comments` | Protected (RBAC) | Post public reply or internal staff note (staff only) |
| `GET` | `/api/tickets/:id/activity` | Protected (RBAC) | Fetch chronological activity log (internal entries stripped for users) |

### Dashboards & Admin
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard/summary` | Protected | Role-scoped summary stats & recent activity for User/Agent dashboards |
| `GET` | `/api/admin/dashboard` | Admin only | Aggregated analytics, trends, workload & unassigned queue |
| `GET` | `/api/admin/agents` | Admin only | Active assignable agents and admins |
| `GET` | `/api/admin/users` | Admin only | Paginated user/agent directory with ticket counts |
| `POST` | `/api/admin/users` | Admin only | Create a new user, agent, or admin account |
| `PATCH` | `/api/admin/users/:id` | Admin only | Update account name, role, or active status (prevents self-lockout & last-admin removal) |

---

## 9. Installation Instructions

```bash
# Clone the repository
git clone https://github.com/<your-username>/helpdesk-mern-support-system.git
cd helpdesk-mern-support-system

# Install backend dependencies
npm --prefix server install

# Install frontend dependencies
npm --prefix client install
```

---

## 10. Environment Variables

Copy the example files and fill in your real values. **Never commit `.env` files or credentials.**

### `server/.env` (from `server/.env.example`)
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/helpdesk?retryWrites=true&w=majority
JWT_SECRET=<long-random-secret-at-least-32-chars>
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

### `client/.env` (from `client/.env.example`)
```env
VITE_API_URL=http://localhost:5000/api
```

---

## 11. Step-by-Step Guide to Run Locally

Make sure you have **Node.js 18+** and a **MongoDB Atlas** connection string (or local MongoDB URI) ready.

### Step 1: Install dependencies
From the project root folder, install packages for both the backend and frontend:
```bash
npm --prefix server install
npm --prefix client install
```

### Step 2: Set up your environment files
Copy the example files so each app has its own local config (both `.env` files are already git-ignored so your secrets stay safe):
- Copy `server/.env.example` → `server/.env` and paste your `MONGODB_URI` plus a long random `JWT_SECRET`.
- Copy `client/.env.example` → `client/.env` (keep `VITE_API_URL=http://localhost:5000/api` for local work).

### Step 3: Create your first real Admin account
This app ships with zero mock data, so the database starts completely clean. Run this once to create your real admin login:
```bash
npm run create-admin -- --name "Your Name" --email "you@yourdomain.com" --password "YourStrongPassword"
```

### Step 4: Start the backend server
Open a terminal in the project root and run:
```bash
npm run dev:server
```
Wait until you see:
- `MongoDB Atlas connected (database: helpdesk).`
- `HelpDesk API server running on http://localhost:5000 (development)`

### Step 5: Start the frontend app
Open a second terminal in the project root and run:
```bash
npm run dev:client
```
Open **http://localhost:5173** in your browser.

### Step 6: Try out the full workflow
1. Sign in with the Admin account you created in Step 3.
2. Go to **Users & Agents** (`/admin/users`) and add a Support Agent account (or register a normal user at `/register`).
3. Open a private/incognito window, register as a regular user, and submit a ticket (`#HD-1001`).
4. Back in the Agent/Admin window, accept or assign that ticket, post a public reply and an internal note, then resolve it—and watch how each role sees only what it's supposed to see.

*(Optional: run `npm test` anytime to execute the 16 automated backend API & RBAC tests against an isolated in-memory database—your real Atlas data is never touched.)*

### Deployment Guide
- **MongoDB Atlas**: Create a cluster, add a database user, allow network access (`0.0.0.0/0` for Render dynamic egress), and copy the connection URI into Render's `MONGODB_URI`.
- **Backend (Render)**: Create a Web Service with Root Directory `server`, Build Command `npm install`, Start Command `npm start`. Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL=https://<your-vercel-app>.vercel.app`.
- **Frontend (Vercel)**: Import repo with Root Directory `client`, Framework Preset `Vite`, Build Command `npm run build`, Output Directory `dist`. Set `VITE_API_URL=https://<your-render-api>.onrender.com/api`. (`client/vercel.json` handles SPA route rewrites.)

---

## 12. Screenshots

Add your captured screenshots here before final submission (e.g., `docs/screenshots/`):
- Login & Role-Based Entry
- User Dashboard
- Support Agent Queue & Internal Notes
- Admin Analytics Dashboard
- Ticket Detail & Unified Activity Timeline
- Admin Users & Agent Management

---

## 13. Testing

Run the automated backend integration & RBAC suite (uses an isolated in-memory MongoDB instance via `mongodb-memory-server`):

```bash
npm test
```

### Automated Test Results (`server/tests/api.test.js` — 16/16 passing)
- [x] Register a new user successfully (and ignore client-supplied `role: "admin"` escalation)
- [x] Prevent duplicate email registration (case-insensitive `409`)
- [x] Login with valid credentials and return sanitized user on `GET /api/auth/me`
- [x] Reject incorrect passwords (`401`)
- [x] Block access to protected routes without authentication (`401`)
- [x] Prevent normal users and agents from accessing admin APIs (`403`)
- [x] Create a support ticket and validate missing/invalid fields (`400` / `201`)
- [x] Admin assignment, agent self-accept, prevention of ticket stealing, status updates, and owner close confirmation
- [x] Public comments + internal staff notes strictly hidden from users (in both comments and activity timeline; denormalized counters never leaked)
- [x] Prevent unauthorized cross-user ticket views, field escalation, and deletions (`403`)
- [x] Handle invalid ObjectId format (`400`) and missing ticket IDs (`404`)
- [x] Search (including `#HD-` prefix lookup), filter, severity priority sorting, `createdAt:asc` sorting, list projection omitting `description`, pagination, and admin dashboard analytics aggregations
- [x] Admin user management, self-deactivation protection (`400`), and immediate rejection of deactivated accounts (`403`)
- [x] Archive/restore toggle and cascading permanent delete of ticket + comments + activity logs
- [x] Concurrent ticket creation on empty DB generates unique sequential IDs (`HD-1001`–`HD-1005`) via atomic pipeline update
- [x] Malformed JSON (`400`), invalid `assignedTo` query (`400`), and disallowed CORS origin (`403`)

---

## 14. Code0 AI Development Experience

> **Note:** Fill in this section honestly after completing 3–5 real development activities using the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0). Do not fabricate entries.

```text
Activity 1:
Date:
Task:
How Code0 assisted:
What I verified independently:
Final outcome:

Activity 2:
Date:
Task:
How Code0 assisted:
What I verified independently:
Final outcome:

Activity 3:
Date:
Task:
How Code0 assisted:
What I verified independently:
Final outcome:
```

---

## 15. Known Limitations

- **No file attachments yet**: Tickets currently accept formatted text descriptions and replies (object storage integration like S3/Cloudinary can be added as a P2 feature).
- **Polling / manual refresh for updates**: Real-time push updates via Socket.IO are not included in this release.
- **No email notifications or password reset flow**: Password reset via emailed one-time tokens and status change emails require an SMTP/email provider (e.g., Resend, Nodemailer).
- **Bearer JWT stored in browser `localStorage`**: Chosen for reliable cross-origin compatibility between Vercel and Render; harden with CSP headers and short-lived access tokens + refresh cookies in a same-site custom domain setup.
- **No automated frontend component/E2E suite yet**: API & RBAC are covered by Vitest + Supertest (`16/16` passing) plus live HTTP smoke checks against MongoDB Atlas; interactive browser clicks should be run during final manual QA before submission.

---

## 16. Future Improvements

- Real-time ticket updates & typing indicators using **Socket.IO**.
- Email notifications (Nodemailer / Resend) for ticket creation, assignment, replies, and SLA breaches.
- File attachments via Cloudinary or AWS S3 with MIME/size validation.
- Forgot/reset password flow with expiring single-use tokens.
- SLA escalation rules and CSV export for admin analytics and audit logs.
- Frontend E2E testing with Playwright and React Testing Library.
