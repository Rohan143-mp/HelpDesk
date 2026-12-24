# HelpDesk – Smart Support Ticket Management System

A full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) support ticket platform built to keep requests, conversations, ownership, and team visibility in one place—backed by MongoDB Atlas with role-based access control and zero mock data.

---

## 1. The Practical Problem This App Solves

In most growing teams, help requests show up everywhere—emails, chat messages, quick pings, and spreadsheets. It works fine when there are five requests a week, and then breaks down fast:

- Nobody knows who actually owns an issue or whether it has already been fixed.
- Urgent outages sit buried right next to minor feature ideas because nothing tracks priority.
- Requesters keep chasing for updates because they can't see progress.
- Support staff end up debugging in side chats so internal guesses or logs don't leak to the requester.
- Managers can't quickly see common failure areas, response times, or overloaded agents.

**HelpDesk replaces that day-to-day chaos** with one organized workspace from ticket creation to closure—clear ownership, clear priority, a full audit trail, and private staff-only notes.

---

## 2. Core Features & User Workflows

### Key Features
- **Authentication & RBAC**: Register, login, logout, `bcrypt` password hashing, JWT auth, Zod validation, and strict server-side role guards (`user`, `agent`, `admin`). Self-registration always assigns `user`.
- **Full Ticket Lifecycle**: Sequential readable IDs (`HD-1001`, `HD-1002`, …), categories, priorities (`Low`–`Critical`), statuses (`Open`, `In Progress`, `Resolved`, `Closed`), edit controls, archive/restore, and cascading delete (admin).
- **Unified Conversation & Activity Timeline**: Public replies, internal staff notes, assignments, and status changes stored in separate MongoDB collections and rendered chronologically.
- **Private Internal Notes**: Agents and admins can post debugging notes hidden completely from regular users—both in the UI and stripped at the API level.
- **Search, Filter, Sort & Pagination**: Prefix search by ticket ID (`#HD-1001`), keyword search, status/priority/category/queue filters, severity/workflow sorting, and server-side pagination.
- **Role-Specific Dashboards & Charts**: Live `recharts` visualizations, dark/light mode, average first-response time, and average resolution time.
- **Admin Safety Guards**: Create/manage staff accounts, change roles, and toggle active status while preventing self-lockout and removal of the last active admin.

### How Each Role Uses HelpDesk
1. **User**: Signs up at `/register` → views their counts on `/dashboard` → submits a ticket at `/tickets/new` → tracks replies and edits open tickets → once marked **Resolved**, confirms **Close Ticket** or **Reopen**.
2. **Support Agent**: Opens `/agent` → switches between **Assigned to Me** and the **Unassigned Queue** → clicks **Accept** to claim a ticket → moves it to **In Progress**, posts public replies and private internal notes, and resolves it.
3. **Admin**: Monitors KPIs, 7-day trends, category breakdown, SLA averages, and agent workload on `/admin` → quick-assigns unassigned tickets → manages accounts and roles on `/admin/users` → archives or permanently deletes tickets when needed.

---

## 3. User Roles

| Role | Access |
| --- | --- |
| **User** (`user`) | Create/view/edit own open tickets, post public replies, close/reopen own resolved tickets. Blocked from other users' tickets, internal notes, `/agent`, and `/admin`. |
| **Support Agent** (`agent`) | View assigned & unassigned tickets, self-accept unassigned tickets, update priority/status on assigned tickets, post public replies and internal notes. Blocked from admin APIs. |
| **Admin** (`admin`) | Full access to all tickets (including archived), assignment/reassignment, archive/delete, analytics dashboard, and user/agent account management. |

---

## 4. Tech Stack

- **Database**: MongoDB Atlas & Mongoose
- **Backend**: Node.js, Express.js, JWT, `bcrypt`, Zod, `helmet`, `cors`, `morgan`
- **Frontend**: React 18, Vite, React Router v7, Tailwind CSS v4, Axios, `recharts`, `react-icons`
- **Testing**: Vitest, Supertest, `mongodb-memory-server`

---

## 5. Architecture & Folder Structure

```mermaid
flowchart LR
    Client["React SPA (Vite + Tailwind + Recharts)"]
    API["Express.js REST API"]
    MW["Helmet, CORS, JWT Auth, RBAC, Zod"]
    Ctrl["Controllers: Auth, Tickets, Dashboard, Admin"]
    DB[("MongoDB Atlas")]

    Client -->|"Axios + Bearer JWT"| API --> MW --> Ctrl --> DB
```

```text
HelpDesk/
├── package.json              # Convenience root scripts
├── .gitignore
├── client/                   # React + Vite frontend (Vercel)
│   ├── .env.example
│   ├── vercel.json           # SPA rewrite config
│   └── src/
│       ├── api/              # Axios client & interceptors
│       ├── context/          # Auth, Theme, Toast contexts
│       ├── components/       # charts, layout, tickets, ui
│       ├── pages/            # Auth, Dashboards, Tickets, Admin
│       └── utils/            # Constants & formatters
└── server/                   # Express + Mongoose API (Render)
    ├── .env.example
    ├── src/
    │   ├── config/           # env.js & db.js
    │   ├── models/           # User, Ticket, Comment, ActivityLog, Counter
    │   ├── middleware/       # auth, validate, errorHandler
    │   ├── validators/       # Zod schemas
    │   ├── controllers/      # auth, ticket, dashboard, admin
    │   ├── routes/           # REST route modules
    │   ├── utils/            # ApiError, asyncHandler, helpers, token, logger
    │   ├── app.js            # Express app factory
    │   ├── server.js         # Entrypoint
    │   └── createAdmin.js    # CLI helper to create/promote a real admin
    └── tests/
        └── api.test.js       # 16 automated API & RBAC tests
```

---

## 6. Database Design & Optimizations

Four core collections linked via `ObjectId` references (plus `counters` for atomic sequential ticket IDs):

- **`users`**: `name`, `email` (unique), `password` (`select: false`, bcrypt), `role`, `isActive`, `avatarColor`
- **`tickets`**: `ticketNumber` (unique), `title`, `description`, `category`, `priority`/`priorityRank`, `status`/`statusRank`, `createdBy`, `assignedTo`, `isArchived`, `publicCommentCount`, `internalNoteCount`, `firstResponseAt`, `resolvedAt`, `closedAt`
- **`comments`**: `ticketId`, `userId`, `message`, `isInternal`
- **`activitylogs`**: `ticketId`, `performedBy`, `action`, `field?`, `oldValue?`, `newValue?`, `details`, `isInternal`
- **`counters`**: Atomic aggregation-pipeline sequence (`HD-1001`, `HD-1002`, …) safe under concurrent writes.

**Optimizations:** `versionKey: false` and `undefined` optional defaults for compact BSON; ESR compound indexes with zero redundant single-field duplicates; partial index on `resolvedAt`; atomic comment counters (avoiding `Comment.aggregate()` on list queries while keeping internal counts hidden); single-pass `$facet` aggregations on dashboards; `-description` projection + `.lean()` on list reads; bulk `ActivityLog.insertMany()` on multi-field edits; connection pooling + `zlib` wire compression.

---

## 7. API Endpoints

Protected routes require `Authorization: Bearer <token>`. Base URL: `http://localhost:5000/api`.

| Group | Endpoints |
| --- | --- |
| **Health & Auth** | `GET /health`, `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| **Tickets** | `GET /tickets`, `POST /tickets`, `GET /tickets/:id`, `PATCH /tickets/:id`, `DELETE /tickets/:id` *(admin)* |
| **Workflow & Timeline** | `PATCH /tickets/:id/assign`, `PATCH /tickets/:id/status`, `PATCH /tickets/:id/archive` *(admin)*, `GET/POST /tickets/:id/comments`, `GET /tickets/:id/activity` |
| **Dashboards & Admin** | `GET /dashboard/summary`, `GET /admin/dashboard`, `GET /admin/agents`, `GET/POST /admin/users`, `PATCH /admin/users/:id` |

---

## 8. Steps to Run Locally

**Prerequisites:** Node.js 18+ and a MongoDB Atlas URI (or local MongoDB instance).

1. **Clone and install dependencies**
   ```bash
   git clone https://github.com/Rohan143-mp/HelpDesk.git
   cd HelpDesk
   npm --prefix server install
   npm --prefix client install
   ```

2. **Configure environment variables** (never commit `.env` files)
   - Copy `server/.env.example` → `server/.env`:
     ```env
     PORT=5000
     NODE_ENV=development
     MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/helpdesk?retryWrites=true&w=majority
     MONGODB_DB_NAME=helpdesk
     JWT_SECRET=<long-random-secret-at-least-32-chars>
     JWT_EXPIRES_IN=7d
     CLIENT_URL=http://localhost:5173
     ```
   - Copy `client/.env.example` → `client/.env`:
     ```env
     VITE_API_URL=http://localhost:5000/api
     ```

3. **Create your first Admin account** *(database starts completely empty)*
   ```bash
   npm run create-admin -- --name "Your Name" --email "you@yourdomain.com" --password "YourStrongPassword"
   ```

4. **Start backend & frontend** (in two terminals)
   ```bash
   npm run dev:server   # http://localhost:5000
   npm run dev:client   # http://localhost:5173
   ```

5. **Try the full flow**: Sign in as Admin → create a Support Agent in `/admin/users` → open an incognito tab, register a regular user at `/register`, submit a ticket (`#HD-1001`) → accept/assign, post a public reply & internal note, and resolve it.

### Deployment
- **Backend (Render)**: Root directory `server`, build `npm install`, start `npm start`. Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` to your Vercel URL.
- **Frontend (Vercel)**: Root directory `client`, framework `Vite`, build `npm run build`, output `dist`. Set `VITE_API_URL=https://<your-render-api>.onrender.com/api`. (`client/vercel.json` handles SPA routing.)

---

## 9. Screenshots & Short Demonstration

### User Workflow

**1. User Dashboard after registration (empty state & welcome toast)**
![User Dashboard after signup](Screenshots/1.png)

**2. Create Support Ticket (`/tickets/new`)**
![Create Support Ticket page](Screenshots/2.png)

**3. Ticket Detail & Activity Timeline (`#HD-1001`)**
![Ticket detail and activity timeline](Screenshots/3.png)

**4. User Dashboard updated live with the new ticket**
![User Dashboard with live ticket data](Screenshots/4.png)

### Admin & Agent Workflow

**5. Admin Analytics Dashboard (`/admin`)**
![Admin Analytics Dashboard](Screenshots/admin%201.png)

**6. Users & Support Agents Management (`/admin/users`)**
![Users and Support Agents management](Screenshots/admin%202.png)

**7. Agent Queue Dashboard (`/agent`)**
![Agent Queue Dashboard](Screenshots/admin%203.png)

---

## 10. Testing

Run the automated backend API & RBAC test suite (uses an isolated in-memory MongoDB instance, never touching Atlas):

```bash
npm test
```

**16/16 passing** in `server/tests/api.test.js` — covering auth & role-escalation prevention, duplicate emails (`409`), wrong passwords (`401`), unauthenticated access (`401`), admin/cross-user RBAC (`403`), ticket validation (`400`), assignment & self-accept, internal note isolation, invalid/missing IDs (`400`/`404`), search/filtering/sorting/pagination/analytics, admin self-deactivation guard & immediate deactivation lockout, archive/cascading delete, concurrent ticket ID generation, malformed JSON (`400`), invalid query params (`400`), and disallowed CORS origins (`403`).

---

## 11. AI Development Experience (Code0)

### 1. Basic Project Structure Evaluation
- **How Code0 was used:** Used Code0 to review the MERN project structure and suggest improvements in folder organization.
- **What I verified myself:** Checked the folder structure, imports and separation of frontend and backend code.
- **Outcome:** Improved code organization and maintainability.

### 2. Testing & Edge-Case Checks
- **How Code0 was used:** Used Code0 to identify possible issues with login, ticket creation and invalid inputs.
- **What I verified myself:** Tested API responses and different input scenarios using Postman.
- **Outcome:** Identified potential errors and improved application reliability.

### 3. Documentation & README Review
- **How Code0 was used:** Used Code0 to organize and improve the README documentation.
- **What I verified myself:** Checked setup instructions, dependencies and environment variables.
- **Outcome:** Made the project easier to understand and set up.

### 4. Code Cleanup & Readability Review
- **How Code0 was used:** Used Code0 to review code and suggest improvements in readability and structure.
- **What I verified myself:** Reviewed the suggested changes and checked that existing functionality still worked.
- **Outcome:** Improved code consistency and readability.

---

## 12. Known Limitations & Future Improvements

**Current limitations:**
- Text-only tickets and replies (no file attachments yet).
- No real-time WebSocket push updates or email notifications/password-reset flow yet.
- Bearer JWT stored in `localStorage` for straightforward Vercel ↔ Render cross-origin compatibility.
- Automated tests currently cover backend APIs & RBAC; frontend E2E tests are not yet added.

**Planned next:** Socket.IO live updates, email notifications (Nodemailer/Resend), file attachments (S3/Cloudinary), password reset flow, CSV audit exports, and Playwright/RTL frontend tests.
