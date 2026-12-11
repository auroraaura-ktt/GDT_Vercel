# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Project Structure

The app now has a frontend and backend split:

- `client` layer: the existing React + Vite app in the repository root
- `server` layer: a Node.js + Express API with JWT auth, role checks, MongoDB persistence, and Neon video-post storage

### Server stack

- `POST /api/auth/register` hashes passwords with bcrypt and creates users in MongoDB with `role: user`
- `POST /api/auth/login` verifies credentials and returns a JWT containing `id` and `role`
- `GET /api/users/me` requires a valid token
- `GET /api/users` is restricted to `admin` and `moderator`
- `DELETE /api/users/:id` is restricted to `admin`

MongoDB stores accounts and existing non-video social posts. New video posts,
including their feed metadata and video bytes, are stored in Neon PostgreSQL.
Data that existed only in the deleted Neo4j instance is not available or
recoverable through this cutover.

### Local development

1. Install frontend dependencies in the repo root with `npm install`.
2. Install backend dependencies in `server/` with `npm install`.
3. Copy `server/.env.example` to `server/.env` and set your MongoDB, Neon, and JWT values.
4. Start both apps from the repo root with `npm run dev`.
5. If you want separate processes, use `npm run dev:client` and `npm run dev:server`.

### Video posts

The feed accepts MP4 and WebM videos up to 10 seconds and 15 MB. Set
`DATABASE_URL` to the Neon PostgreSQL connection string, then run this once
from `server/` to create the video-post table and indexes:

```bash
npm run migrate:video-posts
```

### Promote a user to admin

To bootstrap your first admin account, run this from `server/` after the user exists in MongoDB:

```bash
npm run promote-user -- --email=user@example.com --role=admin
```

You can also promote by user id:

```bash
npm run promote-user -- --id=123 --role=admin
```

### Seed the guest account

After configuring the server's database connection, run:

```bash
npm run seed-guest
```

This creates or updates a verified regular user with email `guest@miit.edu.mm`,
username `guest`, and password `guest`. The password is stored as a bcrypt hash.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
