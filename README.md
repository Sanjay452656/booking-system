# Eventify — Full-Stack Event Discovery & Ticketing Platform

A full-stack **MERN + Razorpay** event discovery, seat reservation, and ticketing platform with atomic inventory control, timed checkout holds, digital admit passes, and server-verified payment processing.

- **Live Frontend (Vercel):** [eventify-ten-tau.vercel.app](https://eventify-ten-tau.vercel.app)
- **Backend API (Render):** [eventify-grfi.onrender.com](https://eventify-grfi.onrender.com)

---

## Table of Contents

- [Problem Statement](#problem-statement)
- [Tech Stack](#tech-stack)
- [Architecture Diagram](#architecture-diagram)
- [Features](#features)
- [Database Schema](#database-schema)
- [API Endpoints](#api-endpoints)
- [Local Setup Instructions](#local-setup-instructions)
- [Deployment (Render & Vercel)](#deployment-render--vercel)

---

## Problem Statement

High-demand live events suffer from three recurring ticketing failures:

1. **Overselling under concurrency:** Non-atomic read-then-write seat checks allow two users to book the same last remaining seats simultaneously.
2. **Abandoned checkouts locking inventory:** Users who open a payment gateway and drop off leave seats permanently unavailable if reservations have no expiration or rollback mechanism.
3. **Unreliable client-only payment confirmation:** Confirming tickets solely from client-side callbacks opens the door to signature tampering, mismatched orders, or lost confirmations when a browser disconnects mid-payment.

**Eventify** solves these with atomic MongoDB seat decrements (`$gte` + `$inc`), 5-minute reservation holds with automatic seat restoration, HMAC-SHA256 order-bound Razorpay verification, and a raw-body Razorpay webhook fallback.

---

## Tech Stack

### Frontend
| Technology | Purpose |
| --- | --- |
| **React 19 + Vite 7** | Component UI and fast production bundling |
| **React Router DOM v6** | Client-side routing with `ProtectedRoute` and `RoleRoute` guards |
| **Tailwind CSS v4** | Utility styling alongside custom CSS design tokens |
| **Axios** | HTTP client with JWT request interceptor & `401` session sync |
| **Lucide React** | Consistent stroke iconography |
| **Razorpay Checkout JS** | Hosted payment modal integration |

### Backend
| Technology | Purpose |
| --- | --- |
| **Node.js + Express 5** | REST API, middleware pipeline, and global error handling |
| **MongoDB + Mongoose 9** | Document modeling, atomic updates, and TTL indexes |
| **JSON Web Tokens (`jsonwebtoken`)** | Stateless authentication (`7d` expiry) & role claims (`USER`, `ORGANIZER`) |
| **bcryptjs** | Salted password hashing |
| **Joi** | Strict schema validation (`allowUnknown: false`) |
| **express-rate-limit** | Brute-force protection on `/api/auth` |
| **Razorpay Node SDK + Node `crypto`** | Order creation, `timingSafeEqual` HMAC-SHA256 verification, and webhooks |

### Infrastructure
- **Vercel** (Frontend SPA hosting with `vercel.json` rewrite rules)
- **Render** (Backend Node web service)
- **MongoDB Atlas** (Managed cloud database)

---

## Architecture Diagram

```mermaid
flowchart LR
    User["User Browser (React + Vite on Vercel)"]
    API["Express 5 REST API (Render)"]
    DB[("MongoDB Atlas")]
    RZP["Razorpay Gateway"]

    User -- "1. Auth / Browse / Reserve Seats (JWT + Axios)" --> API
    API -- "2. Atomic $inc (-quantity) & Create PENDING Booking (5m TTL)" --> DB
    User -- "3. Create Order / Verify Signature" --> API
    API -- "4. orders.create() & HMAC-SHA256 Verify" --> RZP
    User -- "5. Complete Payment in Modal" --> RZP
    RZP -. "6. Webhook (payment.captured / order.paid)" .-> API
    API -- "7. Mark CONFIRMED & $unset expiresAt" --> DB
```

### Booking & Seat Hold Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: "POST /api/bookings (Atomic seat decrement, 5m hold)"
    PENDING --> CONFIRMED: "Free event (/bookings/confirm) OR Razorpay verified (/payments/verify or webhook)"
    PENDING --> CANCELLED: "User cancels (/bookings/cancel) OR 5m hold expires (seats restored)"
```

---

## Features

### Attendee Experience
- **Interactive Event Discovery:** Real-time search (`/` shortcut to focus), category pills with counts, `Free / Paid` filter, `Available seats only` toggle, multi-criteria sorting, and **Grid / List** view switcher.
- **Event Detail & Checkout:** Quantity stepper with quick presets (`1x`, `2x`, `4x`), live seat availability bar, `.ics` calendar export, share link, instant confirmation for free (`₹0`) events, and Razorpay checkout for paid events.
- **Active Hold Recovery:** Dismissing the payment modal keeps seats held for 5 minutes with a live `MM:SS` countdown, **Resume Payment**, and **Release Seat Hold** actions.
- **My Bookings & Digital Ticket Pass:** Status filter tabs (`All`, `Confirmed`, `Pending`, `Cancelled`), live expiry timers, in-page cancellation confirmation modal, and an interactive **Admit Pass** modal with a deterministic SVG barcode and print support.

### Organizer Experience
- **Role-Protected Publishing Studio (`/create-event`):** Accessible only to `ORGANIZER` accounts, featuring date presets, a one-click free-event toggle, character counters, inline validation, and a **Live Listing Preview** card.

### Security & Reliability
- **Atomic Seat Inventory:** Prevents overselling via `Event.findOneAndUpdate({ _id, availableSeats: { $gte: quantity } }, { $inc: { availableSeats: -quantity } })`.
- **Automatic Hold Cleanup:** Background sweep restores `availableSeats` from expired `PENDING` bookings before TTL deletion, while `$unset: { expiresAt: 1 }` preserves `CONFIRMED` and `CANCELLED` bookings permanently.
- **Order-Bound Payment Verification:** Persists `razorpayOrderId` on each booking, verifies `razorpay_order_id` matches the booking, compares HMAC signatures using `crypto.timingSafeEqual`, and supports raw-body Razorpay webhooks.

---

## Database Schema

```mermaid
erDiagram
    USER ||--o{ EVENT : "organises"
    USER ||--o{ BOOKING : "places"
    EVENT ||--o{ BOOKING : "reserved_for"

    USER {
        ObjectId _id PK
        String name
        String email UK
        String password
        String role "USER | ORGANIZER"
        Date createdAt
        Date updatedAt
    }

    EVENT {
        ObjectId _id PK
        String title
        String description
        Date date
        Number price
        Number totalSeats
        Number availableSeats
        String category
        String location
        String image
        ObjectId organiser FK
        Date createdAt
        Date updatedAt
    }

    BOOKING {
        ObjectId _id PK
        ObjectId user FK
        ObjectId event FK
        Number quantity
        String status "PENDING | CONFIRMED | CANCELLED"
        String razorpayOrderId
        String razorpayPaymentId
        Number amountPaid
        Date expiresAt "TTL index (unset on CONFIRMED/CANCELLED)"
        Date createdAt
        Date updatedAt
    }
```

---

## API Endpoints

| Group | Method | Endpoint | Auth / Notes |
| --- | --- | --- | --- |
| **Health** | `GET` | `/health` | Public health check |
| **Auth** | `POST` | `/api/auth/register` | Public (rate-limited: 20 req / 15m) |
| **Auth** | `POST` | `/api/auth/login` | Public (rate-limited: 20 req / 15m) |
| **Events** | `GET` | `/api/events` | Public, sorted by upcoming date |
| **Events** | `GET` | `/api/events/:id` | Public |
| **Events** | `POST` | `/api/events` | Protected (`ORGANIZER` role) |
| **Bookings** | `GET` | `/api/bookings/my` | Protected (expires stale holds on read) |
| **Bookings** | `POST` | `/api/bookings` | Protected (atomic seat hold) |
| **Bookings** | `POST` | `/api/bookings/confirm` | Protected (free events only) |
| **Bookings** | `POST` | `/api/bookings/cancel` | Protected (releases seats atomically) |
| **Payments** | `POST` | `/api/payments/create-order` | Protected (creates/reuses Razorpay order) |
| **Payments** | `POST` | `/api/payments/verify` | Protected (HMAC-SHA256 + order binding) |
| **Payments** | `POST` | `/api/payments/webhook` | Raw JSON + `x-razorpay-signature` |

---

## Local Setup Instructions

### Prerequisites
- **Node.js** v18+ and **npm**
- **MongoDB** (local instance or MongoDB Atlas URI)
- **Razorpay** Test API Keys (for paid event checkout)

### 1. Clone the Repository
```bash
git clone https://github.com/Sanjay452656/booking-system.git
cd booking-system
```

### 2. Configure & Start the Backend
```bash
cd backend
npm install
```

Create `backend/.env`:
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/eventify
JWT_SECRET=your_super_secret_jwt_key
CLIENT_URL=http://localhost:5173
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_optional_webhook_secret
```

*(Optional)* Seed 10 sample events and a demo organizer account (`organizer@eventify.demo` / `Demo@1234`):
```bash
node seed.js
```

Start the backend dev server:
```bash
npm run dev
```

### 3. Configure & Start the Frontend
Open a second terminal:
```bash
cd frontend
npm install
```

Create `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000/api
VITE_RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
```

Start the Vite dev server:
```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Deployment (Render & Vercel)

1. **Backend (Render):**
   - Root Directory: `backend`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Health Check Path: `/health`
   - Environment Variables: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (your Vercel URL without a trailing slash), `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and optionally `RAZORPAY_WEBHOOK_SECRET`.

2. **Frontend (Vercel):**
   - Root Directory: `frontend`
   - Framework Preset: `Vite` (`frontend/vercel.json` handles SPA rewrites)
   - Environment Variables: `VITE_API_URL` (`https://<your-render-service>.onrender.com/api`) and `VITE_RAZORPAY_KEY_ID`.
