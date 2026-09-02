# SolarWeb — Philippines Solar Estimation Platform

AI-powered solar planning platform for Philippine homeowners. Estimate system size, savings, ROI, and get complete component recommendations.

## Tech Stack

- Next.js 15 (App Router) + React 19 + TypeScript
- Tailwind CSS + shadcn/ui + Framer Motion
- Prisma + PostgreSQL
- Auth.js (Google + demo credentials)
- TanStack Query + Zustand + Recharts

## Getting Started

```bash
cp .env.example .env
npm install
npx prisma db push
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `AUTH_SECRET` | Auth.js secret (`openssl rand -base64 32`) |
| `AUTH_URL` | App URL (e.g. `http://localhost:3000`) |
| `AUTH_GOOGLE_ID` | Google OAuth client ID (optional) |
| `AUTH_GOOGLE_SECRET` | Google OAuth secret (optional) |

## Features

- 7-step solar calculator wizard
- Quick estimate (30 seconds)
- Specialized calculators: panels, batteries, inverters, ROI
- Results dashboard with charts and PDF export
- AI recommendations (rules engine)
- Learning center with educational articles
- User dashboard (save/compare projects)
- Admin panel (products, rates, constants)
- SEO: sitemap, robots.txt, JSON-LD structured data

## Deploy to Vercel

1. Connect repository to Vercel
2. Add PostgreSQL (Neon/Vercel Postgres)
3. Set environment variables
4. Deploy

## Disclaimer

Estimates are for planning purposes only. Consult a licensed solar engineer before installation.
