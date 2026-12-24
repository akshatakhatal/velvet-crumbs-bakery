# Velvet Crumb Bakery

A static HTML/CSS/JavaScript bakery storefront with a Node.js, Express, Prisma, and SQLite backend.

## Start locally

1. Install Node.js 20 or newer.
2. Install dependencies:

   ```powershell
   npm install
   ```

3. Copy `.env.example` to `.env` and keep the generated local secret for development.
4. Create/reset the database:

   ```powershell
   npm run db:push
   npm run db:seed
   npm start
   ```

5. Open `http://localhost:3000`.

## Demo accounts

- Customer: register through `/login.html`, or use `demo@velvetcrumb.in` / `demo123`.
- Admin: `admin@velvetcrumb.in` / `bakery123`

The demo admin password is seeded from `js/data.js`. Replace it and reseed securely before sharing the app publicly.

## Database

The initial local database is SQLite at `prisma/dev.db`. It is not committed. Product, coupon, customer, order, review, settings, newsletter, and custom-cake data is stored in the database.

To move to PostgreSQL later:

1. Set `provider = "postgresql"` in `prisma/schema.prisma`.
2. Set `DATABASE_URL` to a PostgreSQL connection string.
3. Run `npx prisma migrate dev`.

## API areas

- `/api/products`, `/api/categories`, `/api/coupons`, `/api/reviews`
- `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`
- `/api/checkout`, `/api/account`
- `/api/admin/*` for protected admin operations

Orders use `PAY AT COUNTER`, start as `UNPAID`, and can be marked paid by the admin dashboard. This project does not integrate a payment gateway.
