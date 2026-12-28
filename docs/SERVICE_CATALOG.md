# Service Catalog and Request Fulfillment

This feature adds a service catalog and a request lifecycle alongside the existing incident-ticket workflow.

## Capabilities

- Browse active catalog entries using category, audience, search, sort and pagination filters.
- Create and maintain catalog entries as an administrator.
- Use category-specific request forms for access, accounts, hardware, software, network, security, facilities and data services.
- Create a draft request and submit it through a controlled state transition.
- Route requests through ordered manager and service-owner approval steps when approval is required or estimated cost reaches the configured threshold.
- Record approval decisions, rejection notes, fulfillment notes, actual cost and an auditable event history.
- Add public requester comments and support-only internal comments.
- Track target dates against a configurable weekday business calendar.
- Review service demand, spend, fulfillment rates, workload and SLA summaries.
- Receive deterministic escalation candidates and rank support agents using skill match, availability and workload.

## API

All endpoints require a valid bearer token.

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/service-catalog` | Signed-in users |
| GET | `/api/service-catalog/:id/form` | Users allowed to view the catalog item |
| POST | `/api/admin/service-catalog` | Admin |
| PATCH | `/api/admin/service-catalog/:id` | Admin |
| POST | `/api/service-requests` | Eligible requester |
| GET | `/api/service-requests` | Requester or support |
| GET | `/api/service-requests/:id` | Requester or support |
| POST | `/api/service-requests/:id/submit` | Requester or support |
| POST | `/api/service-requests/:id/approvals/:approvalId` | Assigned approver or admin |
| POST | `/api/service-requests/:id/fulfill` | Support |
| POST | `/api/service-requests/:id/cancel` | Requester or support |
| GET | `/api/service-requests/:id/events` | Requester or support |
| GET | `/api/service-requests/:id/comments` | Requester or support |
| POST | `/api/service-requests/:id/comments` | Requester or support |
| GET | `/api/service-requests/:id/assignment-recommendations` | Support |
| POST | `/api/service-requests/bulk/assign` | Support |
| GET | `/api/admin/service-catalog/analytics` | Support |

## Request lifecycle

`Draft → Submitted → Approved → In Progress → Fulfilled`

When approvals are required, the request moves from `Submitted` to `Awaiting Approval`. Rejection and cancellation are terminal states. Requests in `Waiting for Requester` can be resumed by support after the requester responds.

The server validates every transition and records lifecycle events in the same database transaction as the corresponding state update.

## Local verification

Run these commands from the repository root:

```powershell
npm test
npm run check
```

The tests exercise validation, permissions, approval ordering, lifecycle transitions, business calendars, SLA automation, analytics, reporting, category forms and assignment ranking.
