# HelpDesk Pro

Full-stack IT service desk for raising, assigning, tracking, and resolving support tickets.

## Quick start
1. Install Node.js 18 or newer.
2. Copy .env.example to .env.
3. Set a unique JWT_SECRET (32+ characters in production).
4. Run npm ci, then npm start.
5. Open http://localhost:4300.

Set DATABASE_PATH to change the SQLite file. Environment variables: PORT, NODE_ENV, JWT_SECRET, ALLOWED_ORIGINS, JSON_BODY_LIMIT, DATABASE_PATH.

## Roles
- user: create tickets and view/comment on owned tickets.
- agent: manage all tickets, assignments, analytics, and CSV exports.
- admin: agent capabilities plus user/agent role management.
Public registration always creates a user account.

## API
All protected endpoints require Authorization: Bearer <token>.
- GET /api/health
- POST /api/auth/register and /api/auth/login
- GET /api/auth/me
- POST /api/tickets
- GET /api/tickets/mine?page=1&limit=10
- GET /api/tickets?page=1&limit=10 (agent/admin)
- GET /api/tickets/:id (owner/agent/admin)
- PATCH /api/tickets/:id (agent/admin)
- GET/POST /api/tickets/:id/comments
- GET /api/tickets/:id/events
- GET /api/support/agents
- GET /api/admin/summary and /api/admin/analytics
- GET /api/admin/export/tickets.csv
- GET /api/admin/users and PATCH /api/admin/users/:id/role (admin)

Ticket lists return items and pagination metadata. Page size defaults to 10 and is capped at 50.

## SLA policy
Urgent: 4 elapsed hours; High: 8; Medium: 24; Low: 72. These are starter elapsed-hour targets, not business-hours calculations. Tune src/sla.js.

## Quality checks
Run npm test and npm run check. Tests use Node's built-in node:test runner.

## Security
Production requires a strong JWT_SECRET. CORS uses an explicit origin allowlist. Security headers, request IDs, rate limits, ticket ownership checks, and formula-safe CSV export are enabled. For multiple app instances, replace the in-memory limiter with a shared store.
