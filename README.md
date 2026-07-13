# EOM Backend — Express.js (TypeScript) + MongoDB

A production-style Order Management / E-commerce backend built with **Express.js**, **TypeScript**, and **MongoDB (Mongoose)**.

Includes: **Auth** (JWT access + refresh, RBAC), **Users**, **Categories**, **Items (Products)**, **Orders**, and **Payments** (mock gateway integration pattern), plus the supporting infrastructure you'd expect in a real backend: centralized error handling, request validation, rate limiting, logging, pagination, and Docker support.

----

## ✨ Features

- **TypeScript** with path aliases (`@config`, `@models`, `@controllers`, ...)
- **Auth**: register/login/logout, JWT access + refresh tokens (httpOnly cookies or Bearer header), change password, role-based access control (`user` / `admin`)
- **Users**: profile update, address book (CRUD), admin user management (list/search/paginate, role change, activate/deactivate)
- **Categories**: CRUD, slug generation, parent/child categories
- **Items (Products)**: CRUD, stock management, search + filter + sort + pagination, soft delete
- **Orders**: cart-to-order creation with live stock validation & atomic stock deduction (Mongo transactions), status lifecycle (`pending → processing → shipped → delivered`, or `cancelled`), automatic restock on cancellation, order history
- **Payments**: mock gateway integration (`initiate → verify/capture → refund`) demonstrating a real-world payment flow that's easy to swap for Stripe/Razorpay/PayPal
- **Validation**: schema validation with `zod` for every write endpoint
- **Security**: `helmet`, `cors`, rate limiting, password hashing (`bcryptjs`), httpOnly cookies
- **Error handling**: centralized error middleware normalizing Mongoose/JWT/Zod errors into a consistent JSON shape
- **Logging**: `winston` + `morgan`
- **Seed script** to bootstrap an admin user + sample categories/items
- **Docker** + `docker-compose` (app + MongoDB)

---

## 🗂️ Project Structure

```
src/
├── config/          # env, database connection, logger
├── models/          # Mongoose schemas & TS interfaces (User, Category, Item, Order, Payment)
├── validators/       # zod request-validation schemas
├── middlewares/      # auth, authorize (RBAC), validate, error handler, rate limiter
├── controllers/      # route handlers / business logic
├── routes/           # express routers, mounted under /api/v1
├── utils/             # ApiError, ApiResponse, asyncHandler, jwt helpers, pagination
├── types/             # global TS augmentations (Express Request.user)
├── seed/              # database seed script
├── app.ts             # express app (middleware + routes)
└── server.ts           # entrypoint (connects DB, starts HTTP server, graceful shutdown)
```

**Design notes**

- Controllers are thin and wrapped with `asyncHandler` so thrown `ApiError`s are forwarded to the central error handler — no repetitive try/catch.
- All success responses use the `ApiResponse` envelope: `{ success, statusCode, message, data, meta }`.
- All error responses use a consistent shape: `{ success: false, statusCode, message, errors }`.
- Order creation and cancellation use **MongoDB transactions** to keep stock counts and order documents consistent. This requires MongoDB to be running as a **replica set** (a single-node replica set is fine for local dev — see below).

---

## 🚀 Getting Started

### 1. Prerequisites

- Node.js 18+
- MongoDB 6+ running as a replica set (required for transactions used by Orders). For local dev, a single-node replica set works:

  ```bash
  mongod --replSet rs0 --dbpath /path/to/data
  # then, in a separate mongosh session (one-time):
  mongosh --eval "rs.initiate()"
  ```

  Or just use the provided `docker-compose.yml`, which starts Mongo with `--replSet rs0` (run `rs.initiate()` once as shown in the Docker section below).

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
# then edit .env — at minimum set JWT_ACCESS_SECRET / JWT_REFRESH_SECRET to strong random values
```

### 4. Run in development

```bash
npm run dev
```

Server starts on `http://localhost:5000` (configurable via `PORT`), API mounted under `/api/v1`.

### 5. Seed sample data (optional but recommended)

```bash
npm run seed
```

Creates an admin user (`admin@eom.local` / `Admin@12345`), 3 categories, and 4 sample items.

### 6. Build & run for production

```bash
npm run build
npm start
```

---

## 🐳 Docker

```bash
docker compose up --build -d
# one-time: initialize the replica set required for transactions
docker exec -it eom-mongo mongosh --eval "rs.initiate()"
```

The API will be available at `http://localhost:5000`.

---

## 🔑 Authentication

- On register/login, the API returns `accessToken` + `refreshToken` in the JSON body **and** sets them as httpOnly cookies.
- Send the access token either as a cookie (automatic) or via header: `Authorization: Bearer <accessToken>`.
- When the access token expires, call `POST /api/v1/auth/refresh` with the refresh token (cookie or body) to get a new pair.
- Roles: `user` (default) and `admin`. Admin-only routes are protected with the `authorize('admin')` middleware.

---

## 📚 API Overview

Base URL: `/api/v1`

### Auth — `/auth`
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/register` | Public | Register a new user |
| POST | `/login` | Public | Login |
| POST | `/refresh` | Public | Refresh access token |
| POST | `/logout` | Authenticated | Logout (clears refresh token) |
| GET | `/me` | Authenticated | Get current user profile |
| PATCH | `/change-password` | Authenticated | Change password |

### Users — `/users`
| Method | Route | Access | Description |
|---|---|---|---|
| PATCH | `/me` | Authenticated | Update own profile |
| POST | `/me/addresses` | Authenticated | Add an address |
| DELETE | `/me/addresses/:addressId` | Authenticated | Remove an address |
| GET | `/` | Admin | List/search users (paginated) |
| GET | `/:id` | Admin | Get user by id |
| PATCH | `/:id/role` | Admin | Change a user's role |
| PATCH | `/:id/deactivate` | Admin | Deactivate a user |
| PATCH | `/:id/activate` | Admin | Activate a user |

### Categories — `/categories`
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/` | Public | List categories (paginated, searchable) |
| GET | `/:id` | Public | Get category by id or slug |
| POST | `/` | Admin | Create category |
| PATCH | `/:id` | Admin | Update category |
| DELETE | `/:id` | Admin | Delete category (blocked if items reference it) |

### Items — `/items`
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/` | Public | List items — filter by `category`, `brand`, `minPrice`, `maxPrice`, full-text `search`, `sort` (`price_asc`, `price_desc`, `rating`, `oldest`), paginated |
| GET | `/:id` | Public | Get item by id or slug |
| POST | `/` | Admin | Create item |
| PATCH | `/:id` | Admin | Update item |
| DELETE | `/:id` | Admin | Soft-delete (deactivate) item |
| PATCH | `/:id/stock` | Admin | Adjust stock (`{ quantity: number }`, can be negative) |

### Orders — `/orders`
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/` | Authenticated | Create order from `{ items: [{item, quantity}], shippingAddress }` — validates & deducts stock atomically |
| GET | `/my-orders` | Authenticated | List own orders (paginated, filter by `status`) |
| GET | `/:id` | Authenticated (owner or admin) | Get order by id |
| PATCH | `/:id/cancel` | Authenticated (owner or admin) | Cancel order (only `pending`/`processing`), restocks items |
| GET | `/` | Admin | List all orders (filter by `status`, `paymentStatus`, `user`) |
| PATCH | `/:id/status` | Admin | Transition order status (validated state machine) |

### Payments — `/payments`
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/initiate` | Authenticated | Start a payment for an order (`{ orderId, method }`) |
| POST | `/verify` | Authenticated | Verify/capture a payment (`{ transactionId, status }`) — mock gateway simulation |
| GET | `/my-payments` | Authenticated | List own payments |
| GET | `/:id` | Authenticated (owner or admin) | Get payment by id |
| PATCH | `/:id/refund` | Admin | Refund a captured payment |

> The payment gateway is **mocked** (`simulateGatewayCharge` / `simulateGatewayRefund` in `payment.controller.ts`) so the flow can be tested end-to-end without external credentials. Swap those two functions for real Stripe/Razorpay/PayPal SDK calls in production.

---

## 🧾 Response Shapes

**Success**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Items fetched",
  "data": [ /* ... */ ],
  "meta": { "total": 42, "page": 1, "limit": 10, "totalPages": 5, "hasNextPage": true, "hasPrevPage": false }
}
```

**Error**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed",
  "errors": [ { "path": "body.email", "message": "Invalid email" } ]
}
```

---

## 🛠️ Suggested Next Steps

- Add image upload (e.g. `multer` + S3/Cloudinary) for item/category images — `multer` is already included as a dependency
- Add product reviews/ratings collection
- Add a wishlist / cart persistence model
- Add email notifications (order confirmation, shipping updates) via a queue (BullMQ + Redis)
- Add integration tests (Jest + Supertest) and a CI pipeline
- Swap the mock payment gateway for a real provider (Stripe/Razorpay) and add webhook signature verification
