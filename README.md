# HelpDesk Pro

IT helpdesk ticketing and support workflow system.

## Stack
- Frontend: HTML, CSS, vanilla JavaScript
- Backend: Node.js, Express REST API
- Database: SQLite using better-sqlite3
- Authentication: bcrypt password hashing and JWT

## Run
1. Install Node.js 18 or newer.
2. Extract this ZIP and open this folder in VS Code.
3. Open terminal in this folder and run:
   ```bash
   npm install
   npm start
   ```
4. Open http://localhost:4300

The SQLite database is created automatically on first start.

## Test
- Register a normal user from the UI.
- Sign in and test the main workflow.
- Check API health at `/api/health`.
- Authenticated endpoints require `Authorization: Bearer <token>`.

## Admin access for local testing
Register an account first. Open the generated SQLite database using a SQLite browser and run:
```sql
UPDATE users SET role='admin' WHERE email='your-email@example.com';
```
Sign out and sign in again so the new role is included in the JWT.

## Notes
This is a local development project. Configure a strong JWT_SECRET in your environment before deployment, add rate limiting and HTTPS, and review authorization and input validation for production.
