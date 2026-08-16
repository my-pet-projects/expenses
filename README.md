# Expenses

Personal expense tracker. Import bank CSV/PDF exports, deduplicate transactions, and visualize spending in a dashboard.

## Setup

```bash
pnpm install
cp .env.example .env   # fill in Clerk + Turso credentials
pnpm db:push           # apply schema to a fresh database
pnpm dev
```

## Database

```bash
pnpm db:push    # apply schema changes
pnpm db:studio  # browse data
```

Store credentials in `.env` — never commit secrets.

## Commands

| Command      | Description      |
| ------------ | ---------------- |
| `pnpm dev`   | Start dev server |
| `pnpm test`  | Run unit tests   |
| `pnpm check` | Lint + typecheck |
