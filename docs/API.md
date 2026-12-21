# NammaCity API

Base URL in development: `http://localhost:5000`

All JSON responses use a top-level `message` for action feedback and named resource keys such as `user`, `complaint`, or `complaints`. Errors return `{ "message": "..." }`. Never send passwords, JWT secrets, or upload-provider credentials except during their documented setup.

For protected routes, send:

```http
Authorization: Bearer <JWT>
```

Public registration always creates a citizen account. Admin and official access is granted only through the protected admin workflow or the one-time initial-admin setup command.

## Health and reference data

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | Public | API welcome response. |
| GET | `/api/health` | Public | API and MongoDB connection state. |
| GET | `/api/departments` | Public | Active departments. |
| GET | `/api/categories` | Public | Active complaint categories. |
| POST | `/api/categories` | Admin | Create a category with `name`, optional `description`, and optional `department`. |
| PATCH | `/api/categories/:id` | Admin | Update category fields, including its active status. |

## Authentication and profiles

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Create a citizen. Requires `name`, `email`, and `password` (6+ characters). |
| POST | `/api/auth/login` | Public | Sign in with `email` and `password`. |
| GET | `/api/auth/me` | Any active account | Return the current safe user profile. |
| GET | `/api/users/profile` | Any active account | Read profile. |
| PUT | `/api/users/profile` | Any active account | Update `name` and/or `phone`. |
| GET | `/api/users` | Admin | Paginated account list. Supports `page`, `limit`, `role`, `status`, and `search`. |
| PATCH | `/api/users/:id/status` | Admin | Set `status` to `active` or `suspended`. |

## Complaints

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/complaints` | Citizen | Submit multipart form fields `title`, `description`, `category`, `location`, optional `department`, `latitude`, `longitude`, and up to five `images`. |
| GET | `/api/complaints` | Public | Public explorer. Supports `page`, `limit`, `status`, `category`, `department`, and `search`. |
| GET | `/api/complaints/my` | Citizen | List own reports with pagination and supported filters. |
| GET | `/api/complaints/my/stats` | Citizen | Counts for the signed-in citizen's reports. |
| GET | `/api/complaints/:id` | Public | Read a report by MongoDB ID or public reference (for example `NC-20261221-A1B2C3`). |
| POST | `/api/complaints/:id/upvote` | Citizen | Support a public report once per account. |
| PATCH | `/api/complaints/:id` | Admin | Update supported administrative fields such as `priority` (`Low`, `Normal`, `High`, `Urgent`). |
| POST | `/api/complaints/:id/updates` | Assigned official or admin | Add a progress note. |

Complaint images use the `images` multipart field. Accepted types are JPEG, PNG, and WebP; maximum size is 5 MB per file and five files per request.

## Official operations

All routes require an active official account. An official can only access reports assigned directly to them or to their department.

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/official/complaints` | Paginated authorized queue; supports status/search filters. |
| GET | `/api/official/stats` | Counts scoped to that official's authorized work. |
| GET | `/api/official/complaints/:id` | Authorized report detail. |
| PATCH | `/api/official/complaints/:id/status` | Set status to `Under Review` or `In Progress`; optional `note`. |
| POST | `/api/official/complaints/:id/resolve` | Set `notes` and optional multipart `images` as resolution evidence. |

Resolution evidence uses the same upload constraints. Closed reports cannot be reopened through the official status endpoint.

## Administration

All routes require an active admin account.

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/admin/stats` | Live complaint counts, resolution rate, department breakdown, and recent submissions. |
| GET | `/api/admin/complaints` | Paginated all-complaint management list. |
| PATCH | `/api/admin/complaints/:id/assign` | Assign using `{ "officialId": "<user id>" }`; send `null` to remove assignment. |
| GET | `/api/admin/users` | Account management list. |
| PATCH | `/api/admin/users/:id/status` | Suspend or reactivate an account. |
| POST | `/api/admin/officials` | Create an official with `name`, `email`, `password`, and `department`. |
| GET | `/api/admin/departments` | List all departments including inactive ones. |
| POST | `/api/admin/departments` | Create a department with `name`, `code`, and optional `description`. |
| PUT | `/api/admin/departments/:id` | Update department name, code, description, or active status. |
| GET | `/api/admin/categories` | List all categories including inactive ones. |

## Announcements

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/announcements` | Public | List published notices. |
| GET | `/api/announcements?all=true` | Admin | Include unpublished notices. |
| POST | `/api/announcements` | Admin | Create a notice with `title`, `content`, optional `department`, and `published`. |
| PUT | `/api/announcements/:id` | Admin | Update notice fields. |
| DELETE | `/api/announcements/:id` | Admin | Remove a notice. |

## Status values

`Submitted`, `Under Review`, `Assigned`, `In Progress`, `Resolved`, `Rejected`.

Complaint lists return a `pagination` object with `page`, `limit`, `total`, and `pages`.
