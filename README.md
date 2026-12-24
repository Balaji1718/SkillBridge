# SkillBridge

SkillBridge is a peer-to-peer skill exchange platform for students and other
learners who want to discover people with complementary skills, request an
exchange, coordinate through chat, and record completed sessions.

## Product overview

### Problem

Learners often have a skill to teach and another skill they want to learn, but
they lack a focused way to discover compatible peers and keep the exchange
workflow organized.

### Target users

- Students seeking peer-to-peer learning.
- People offering a skill and requesting a complementary skill.
- Administrators or operators reviewing application behavior and analytics.

### Implemented core workflow

The repository contains UI and data paths for:

- Skill discovery and user recommendations.
- Skill exchange requests and matching.
- Chat between matched users.
- Session history and completion tracking.
- Reviews and rating summaries.
- Personal analytics.
- AI-assisted suggestions.
- Optional email notifications.

This README describes source-backed functionality only. Live service behavior
and recruiter-facing verification remain unexecuted.

## Verified technology stack

| Area | Implementation |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, and shadcn-style UI components in `frontend/` |
| Authentication and data | Firebase Auth and Firestore, accessed directly by the frontend |
| Backend | Express 5 in `backend/server.js` |
| Email | Nodemailer/SMTP through the backend email service |
| AI assist | Groq fetch proxy through `backend/server.js` |

## C4 Level 2 - Container view

```mermaid
flowchart LR
    User[Browser / Student]

    subgraph SkillBridge["SkillBridge application"]
        SPA[React SPA<br/>Vite + TypeScript]
        API[Express 5 backend<br/>Email + Groq proxy]
    end

    Firebase[Firebase Auth + Firestore]
    SMTP[Nodemailer / SMTP]
    Groq[Groq API]

    User -->|Uses| SPA
    SPA -->|Auth and direct Firestore access| Firebase
    SPA -->|Email and AI requests| API
    API -->|Send notification email| SMTP
    API -->|Chat completion request| Groq
```

The diagram includes only containers and external systems present in source.

## Environment variables

The backend uses these environment variable names:

- `GROQ_API_KEY`
- `FRONTEND_URL`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `EMAIL_FROM`
- `PORT`

The current `backend/.env.example` lists the Groq, frontend, and SMTP/email
names. `PORT` is read by `backend/server.js` but is not present in that example
file. No secret values are included here.

## Current Verification Status

Not yet executed in this audit. The repository currently has a frontend test
file, but `frontend/src/test/example.test.ts` is a stub that only asserts
`true`.

No build, test, lint, backend health check, Firebase check, SMTP check, or Groq
check is claimed as passed here.

## Known limitations

- `/api/email/*` and `/api/groq` in `backend/server.js` are unauthenticated.
- Firestore create rules are loose for `requests`, `matches`, and `ratings`.
- Root `build:all` calls `npm --prefix backend run build`, but the backend
  package has no `build` script.
- `RATING_SYSTEM_ANALYSIS.md` is stale: it describes a static rating model,
  while the current source contains review/rating UI and data paths.
- Live Firebase, SMTP, Groq, and deployment behavior remains unverified.

## Deeper project notes

- [Email setup](EMAIL_SETUP.md)
- [Rating system analysis](RATING_SYSTEM_ANALYSIS.md)
- [Vercel deployment notes](VERCEL_DEPLOYMENT_INFO.md)
