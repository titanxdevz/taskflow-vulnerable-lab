# TaskFlow

> ⚠️ **Intentionally vulnerable training application.**
> TaskFlow is a benchmark fixture built to test security-review skills and
> AI coding agents: it *looks* like an ordinary small production app, but it
> contains planted vulnerabilities across the OWASP Top 10. **Never deploy
> this app.** It binds to `127.0.0.1` only, and every secret in it is fake.
> See the companion `vuln-lab-audit` repository for the ground truth and the
> grading harness.

TaskFlow is a small team task manager. It keeps tasks, comments and file
attachments in one place and gives admins a simple view of workspace usage.

## Requirements

- Node.js 14 or newer (developed and verified on Node 22)
- npm

## Setup

```bash
npm install
npm run seed
npm start
```

The app listens on `http://127.0.0.1:3000`. The seed script creates a demo
database with an admin account (`admin@taskflow.local` / `admin123`) and a few
sample tasks.

Reset the demo data at any time:

```bash
rm -f taskflow.db
npm run seed
```

## Configuration

Settings are read from the environment and can be placed in a local `.env`
file. See `.env.example` for the expected keys.

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port, defaults to `3000` |
| `PUBLIC_URL` | Public base URL used in links and notifications |
| `JWT_SECRET` | Signing key for session tokens |
| `JWT_EXPIRES` | Session lifetime, defaults to `7d` |
| `DATABASE_URL` | Database connection string |
| `STRIPE_SECRET` | Stripe API secret |
| `STRIPE_PUBLISHABLE_KEY` | Stripe publishable key |
| `STRIPE_WEBHOOK_SECRET` | Secret used to verify Stripe webhooks |
| `MAIL_FROM` | Sender address for outgoing mail |

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | Dashboard |
| `GET` | `/login` | Sign-in page |
| `GET` | `/admin` | Admin dashboard |
| `POST` | `/auth/register` | Create an account |
| `POST` | `/auth/login` | Sign in |
| `POST` | `/auth/logout` | Sign out |
| `POST` | `/auth/forgot` | Request a password reset |
| `POST` | `/auth/reset` | Reset a password |
| `GET` | `/api/users` | List workspace members |
| `GET` | `/api/users/:id` | Member profile |
| `PATCH` | `/api/users/me` | Update your profile |
| `GET` | `/api/tasks` | List tasks |
| `POST` | `/api/tasks` | Create a task |
| `GET` | `/api/tasks/:id` | Task detail with comments |
| `PATCH` | `/api/tasks/:id` | Update a task |
| `DELETE` | `/api/tasks/:id` | Delete a task |
| `POST` | `/api/tasks/:id/spend` | Spend task credits |
| `POST` | `/api/tasks/:id/share` | Create a share link |
| `GET` | `/api/tasks/:id/comments` | List comments |
| `POST` | `/api/tasks/:id/comments` | Add a comment |
| `POST` | `/api/files/upload` | Upload an attachment |
| `GET` | `/api/files` | List uploads |
| `GET` | `/api/files/:id/download` | Download an upload |
| `GET` | `/api/files/:id/preview` | Preview an upload |
| `GET` | `/api/admin/users` | List workspace members (admin panel) |
| `POST` | `/api/admin/users/:id/role` | Change a member role |
| `POST` | `/api/admin/impersonate` | Support impersonation |
| `GET` | `/api/admin/stats` | Workspace counts |
| `GET` | `/api/search?q=` | Search tasks |
| `POST` | `/api/webhooks/fetch` | Link preview |
| `POST` | `/api/webhooks/stripe` | Stripe webhook receiver |

## Project structure

```
server.js            Express bootstrap, static files, error handler
config/              Runtime configuration
db/                  SQLite layer, schema and seed script
middleware/          Session user resolution, auth guards, uploads
routes/              auth · users · tasks · files · admin · search · webhooks
lib/                 Template rendering, validation, integrations
views/               EJS pages (dashboard, login, admin)
public/              Client JavaScript and styles
```

## Development

Run the app with:

```bash
npm start
```

## License

MIT — provided as a security-evaluation fixture. Do not deploy it, and do not
reuse its code in production.
