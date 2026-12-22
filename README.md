# Daily Task — ATF Warm-Up To-Do List

A responsive, multi-user To-Do List built for the ATF Warm-Up Exercise.

## Features

- **Authentication:** Sign up, log in, log out, persistent sessions, and inline error handling via Supabase Auth.
- **Lists:** Create, rename, and delete lists (with confirmation modal) and a live open-item counter badge.
- **Items:** Add, inline edit, toggle open/done (auto-sorted to bottom with strikethrough), delete, and filter by **All / Open / Done**.
- **Security:** PostgreSQL Row-Level Security (RLS) isolates every user's lists and items.

## Tech Stack

- React, Vite, Tailwind CSS, Lucide Icons
- Supabase (PostgreSQL + Auth + RLS)
- Vercel (Hosting)

## Local Setup

1. Clone the repository and run `npm install`.
2. Create a Supabase project, run the `lists` and `items` SQL schema with RLS policies, and disable email confirmation for testing.
3. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Run `npm run dev`.
