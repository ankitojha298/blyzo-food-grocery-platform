# BLYZO
### Production-Style Food & Grocery Delivery Platform

![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=flat&logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-4.19-000000?style=flat&logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=black)
![MongoDB](https://img.shields.io/badge/MongoDB-8.3-47A248?style=flat&logo=mongodb&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-5.4-DC382D?style=flat&logo=redis&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.7-010101?style=flat&logo=socket.io&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat&logo=tailwind-css&logoColor=white)
![Kafka](https://img.shields.io/badge/Apache_Kafka-2.2-231F20?style=flat&logo=apache-kafka&logoColor=white)
![Razorpay](https://img.shields.io/badge/Razorpay-API-0C2340?style=flat&logo=razorpay&logoColor=white)

**BLYZO** is a portfolio-grade, high-performance hyperlocal food and grocery delivery platform inspired by the engineering standards of platforms like Swiggy, Zomato, and Uber Eats. Built as an end-to-end full-stack platform, it incorporates role-based portals, distributed state validation, geospatial rider dispatch, real-time telemetry, multi-level Redis caching, and a dual payment system.

> **Tagline:** Food. Fast. Fresh.

---

## 📋 Table of Contents
- [Tech Stack](#-tech-stack)
- [System Architecture](#-system-architecture)
- [Multi-Role Portals & Dashboards](#-multi-role-portals--dashboards)
- [Core Engineering Highlights](#-core-engineering-highlights)
  - [Order Lifecycle & State Machine](#1-order-lifecycle--state-machine)
  - [Geospatial Nearest-Rider Dispatch](#2-geospatial-nearest-rider-dispatch)
  - [Dual Payment Pipeline (Razorpay + Test Simulator)](#3-dual-payment-pipeline)
  - [Redis Caching & Instant Invalidation](#4-redis-caching--instant-invalidation)
  - [Centralized Light & Dark Theme Engine](#5-centralized-light--dark-theme-engine)
  - [Resilient Local Fallbacks](#6-resilient-local-fallbacks)
- [Feature Status Matrix](#-feature-status-matrix)
- [REST API Reference](#-rest-api-reference)
- [Demo Credentials & Seed Accounts](#-demo-credentials--seed-accounts)
- [Environment Configuration](#-environment-configuration)
- [Installation & Local Setup](#-installation--local-setup)
- [Automated Testing & Builds](#-automated-testing--builds)
- [Screenshots](#-screenshots)
- [Future Roadmap](#-future-roadmap)
- [License & Credits](#-license--credits)

---

## 🚀 Tech Stack

### Frontend
- **Framework**: React 19 with Vite 8
- **State Management**: Redux Toolkit (Slices for Authentication, Shopping Cart, Orders)
- **Styling & Theming**: Tailwind CSS 3.4 with custom semantic CSS custom properties for instant Light/Dark mode switching
- **Maps & Geolocation**: Leaflet & React-Leaflet
- **Icons & Visuals**: Lucide React, Recharts (Admin & Restaurant Analytics)
- **Notifications**: React Hot Toast with custom event sounds & Web Audio API chimes

### Backend & Middleware
- **Runtime & Framework**: Node.js (v18+) with Express (ES Modules)
- **Database & ODM**: MongoDB with Mongoose 8.3
- **Cache, Geospatial & Locks**: Redis (ioredis) for list caching, geo-spatial coordinates (`GEOADD`/`GEOSEARCH`), and distributed locking (`SETNX`)
- **Real-Time Communication**: Socket.IO 4.7 (Room-based event dispatching for customers, riders, and restaurants)
- **Job Queues & Messaging**: BullMQ (Redis-backed queues) & Apache Kafka (kafkajs for asynchronous order auditing)
- **Security & RBAC**: JWT Access & Refresh tokens, BCrypt password hashing, Helmet security headers, rate-limiting

---

## 📡 System Architecture

BLYZO is constructed as a high-cohesion, modular monolith architecture designed for enterprise scalability and developer ergonomics:

```mermaid
graph TD
    UserClient[React Frontend - Customers / Merchants / Riders / Admin] <-->|HTTPS / REST APIs| Nginx[Nginx Reverse Proxy / Gateway]
    UserClient <-->|WebSockets WSS| SocketIO[Socket.IO Gateway]
    Nginx --> Express[Express Node.js API Service]
    
    subgraph Persistence & Caching
        Express <--> MongoDB[(MongoDB Primary Database)]
        Express <--> Redis[(Redis Cache, Geospatial & Distributed Locks)]
    end

    subgraph Event Streaming & Background Jobs
        Express --> BullMQ[BullMQ Background Queue]
        Express --> KafkaProducer[Kafka Event Producer]
        KafkaProducer --> KafkaBroker[Kafka Broker: ORDER_EVENTS]
        KafkaBroker --> KafkaConsumer[Kafka Audit Consumers]
        BullMQ --> WorkerTasks[Async Worker Handlers]
    end

    subgraph Third-Party Integrations
        Express <--> RazorpayAPI[Razorpay Payment Gateway]
        Express --> Cloudinary[Cloudinary CDN Image Storage]
        Express --> Mailer[Nodemailer SMTP Transporter]
    end
```

---

## 🖥️ Multi-Role Portals & Dashboards

BLYZO provides 5 specialized, role-tailored dashboard interfaces:

### 1. 👨‍💻 Customer Experience
- **Dual-Mode Discovery**: Seamlessly toggle between restaurant food delivery and quick-commerce grocery essentials (15-min dispatch).
- **Interactive Filtering**: Filter by cuisine, dietary preferences (Veg/Non-Veg), minimum rating, delivery speed, and cost-for-two.
- **Unified Cart & Coupon Engine**: Live recalculation of subtotals, packaging charges, GST, delivery fees, and promo code discounts.
- **Real-Time Order Tracking**: Dynamic Leaflet map displaying simulated live rider GPS movements from restaurant to doorstep.
- **Review & Rating System**: Rate restaurants and leave post-delivery feedback with automatic average rating re-indexing.

### 2. 🍳 Restaurant Partner Dashboard
- **Kanban Order Management**: Real-time columnar pipeline: `NEW` ➔ `CONFIRMED` ➔ `PREPARING` ➔ `READY` ➔ `COMPLETED`.
- **Menu Engineering**: Add dishes with images, categories, spice levels, bestseller flags, and live availability toggles.
- **Preferred Rider Pool**: Invite trusted riders in the area to form dedicated, expedited delivery teams.
- **Sales & Revenue Analytics**: Recharts weekly revenue graphs, average order value (AOV), and total order volume counters.

### 3. 🛒 Grocery Store Dashboard
- **Quick-Commerce Inventory**: Multi-category catalogue (Fruits, Vegetables, Dairy, Bakery, Beverages, Snacks, Staples).
- **Packaged Items Management**: Control item unit sizes, stock counts, discounts, and brand metadata.
- **Order Dispatch**: Fast-track packing verification and instant rider dispatch triggers.

### 4. 🚴 Delivery Partner (Rider) Portal
- **Online / Offline Toggle**: Change availability status with automatic Redis geospatial index updates.
- **Task Dispatch Overlay**: Real-time push alert detailing estimated payout, pickup distance, and customer delivery points.
- **Delivery Lifecycle Stepper**: Guided progression buttons (`Start Pickup` ➔ `Food Picked Up` ➔ `Confirm Delivered`).
- **Earnings & Ratings Ledger**: Daily and cumulative earnings breakdown and customer satisfaction ratings.

### 5. 🛡️ Super Admin Control Center
- **Operational Metrics**: Platform-wide GMV, active deliveries, registered users, merchants, and partner statistics.
- **Merchant & Rider Approvals**: Verify onboarding applications with one-click approval, rejection (with reason), and suspension controls.
- **Campaign & Banner Management**: Schedule promotional hero banners, manage sponsors, and monitor real-time impression & click-through rates (CTR).
- **Coupon Manager**: Create platform-wide promo codes with flat/percentage discount caps, minimum order values, and expiry dates.
- **Platform Sandbox Reset**: Single-click fresh-start simulator to wipe mock transactions and test afresh.

---

## ⚙️ Core Engineering Highlights

### 1. Order Lifecycle & State Machine
Orders follow an immutable, deterministic finite state machine implemented in `services/orderStateMachine.js`:

```mermaid
stateDiagram-v2
    [*] --> PLACED
    PLACED --> PAYMENT_FAILED: Payment Signature Fails
    PLACED --> RESTAURANT_REJECTED: Merchant Declines
    PLACED --> CONFIRMED: Payment Verified / COD Accepted
    CONFIRMED --> PREPARING: Kitchen Starts Cooking
    PREPARING --> READY_FOR_PICKUP: Order Packed
    READY_FOR_PICKUP --> RIDER_ASSIGNED: Geospatial Match Found
    RIDER_ASSIGNED --> PICKED_UP: Rider Arrives at Store
    PICKED_UP --> OUT_FOR_DELIVERY: In-Transit to Customer
    OUT_FOR_DELIVERY --> DELIVERED: Customer Receives Delivery
    OUT_FOR_DELIVERY --> DELIVERY_FAILED: Unreachable / Cancellation
    
    CONFIRMED --> CANCELLED: Customer Cancels in Window
    RESTAURANT_REJECTED --> CANCELLED
    DELIVERY_FAILED --> CANCELLED
```

### 2. Geospatial Nearest-Rider Dispatch
When an order transitions to `READY_FOR_PICKUP`:
1. **Geo-Radius Scan**: Redis `GEOSEARCH` scans active online riders within a 5 km radius of the restaurant coordinates.
2. **Filtering**: Riders currently carrying an active delivery are automatically excluded.
3. **Multi-Factor Scoring**:
   $$\text{Score} = (\text{Distance} \times 0.4) + ((5 - \text{Rating}) \times 0.3) + (\text{Active Tasks} \times 0.3)$$
   The lowest score determines the optimal delivery partner.
4. **Distributed Concurrency Lock**: A Redis `SETNX` lock (`lock:rider:assign:<id>`) is acquired with a 15-second TTL to avoid race conditions during concurrent orders.
5. **Real-time Alert**: The matched rider receives an immediate audio-visual task overlay via Socket.IO.

### 3. Dual Payment Pipeline
BLYZO supports both live gateway integrations and sandbox simulations:

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant Client as React App
    participant Server as Express API
    participant Gateway as Razorpay / Test Simulator
    participant DB as MongoDB

    Customer->>Client: Place Order
    Client->>Server: POST /api/orders (Items, Address, Payment Method)
    Server->>Server: Server-side price recalculation & stock validation
    alt Method == COD
        Server->>DB: Create Order (CONFIRMED) & Payment (PENDING)
        Server-->>Client: Return Order Success
    else Method == ONLINE (Razorpay / Test Simulator)
        Server->>Gateway: Initialize Payment Intent (Amount, Currency, Receipt)
        Gateway-->>Server: Return Gateway Order ID
        Server-->>Client: Launch Payment Interface
        Customer->>Client: Submit Card / UPI / NetBanking Details
        Client->>Server: POST /api/payments/verify or /test/create
        Server->>Server: Cryptographic HMAC SHA256 Signature Verification
        Server->>DB: Mark Payment as CAPTURED, Order as CONFIRMED
        Server-->>Client: Payment Success Confirmation
    end
```

- **Test Payment Simulator**: Built-in mock checkout interface with card Luhn/expiry validation, instant simulated UPI launch (Google Pay, PhonePe, Paytm), and a developer failure switch to test exception handling.
- **Idempotency Safeguard**: Orders are guarded by unique idempotency keys to prevent duplicate debiting on network retries.

### 4. Redis Caching & Instant Invalidation
- **Catalog Caching**: Popular restaurant queries and menu payloads are cached in Redis (`restaurants:list:*`, `restaurant:menu:<id>`) with sliding TTLs.
- **Event-Driven Cache Invalidation**: When an administrator approves, rejects, suspends, or reactivates a restaurant, or when a merchant modifies a dish price, BLYZO instantly purges related cache keys, ensuring zero staleness for customers.

### 5. Centralized Light & Dark Theme Engine
- **System Standards**: The entire application strictly follows a standardized dual-palette system configured through semantic CSS variables and Tailwind tokens:
  - **Light Mode**: Background `#F8FAFC`, Surface `#FFFFFF`, Primary `#111827`, Secondary `#475467`, Border `#E4E7EC`
  - **Dark Mode**: Background `#0B0F14`, Surface `#121821`, Input `#151C26`, Secondary `#CBD5E1`, Border `#293342`
- **Zero Inversion Bugs**: No raw un-themed slate colors; full coverage across tables, modals, cards, tooltips, and inputs.

### 6. Resilient Local Fallbacks
To enable seamless development without running 5 external services:
- **Redis Offline**: Automatically falls back to an in-memory cache and map store.
- **Kafka Offline**: Falls back to an in-memory event emitter maintaining topic dispatching.
- **SMTP Offline**: Uses a console-logger mail transporter for authentication and order receipts.

---

## 📊 Feature Status Matrix

| Feature Area | Sub-Feature | Status | Implementation Details |
| :--- | :--- | :--- | :--- |
| **Auth** | JWT Token Rotation | **Production** | Short-lived access tokens (15m) + refresh tokens (7d) in secure cookies. |
| **Auth** | Role-Based Access Control | **Production** | Strict middleware guarding `CUSTOMER`, `RESTAURANT`, `DELIVERY_PARTNER`, `ADMIN`. |
| **Catalog** | Geolocation Search | **Production** | MongoDB `$near` 2dsphere indexes for location-based restaurant listings. |
| **Catalog** | Category & Menu CRUD | **Production** | Full merchant management with image upload support. |
| **Logistics** | Real-time GPS Telemetry | **Production** | WebSocket coordinate streaming with simulated rider movement intervals. |
| **Logistics** | Nearest Rider Dispatch | **Production** | Redis geospatial matching + multi-factor scoring algorithm. |
| **Payments** | Live Razorpay Gateway | **Production** | Cryptographic webhook signature verification and capture handling. |
| **Payments** | Test Payment Sandbox | **Test/Simulated** | Fully featured mock payment sheet with Cards, UPI, NetBanking, and COD. |
| **Marketing**| Dynamic Banner Engine | **Production** | Location-targeted ad impressions, clicks tracking, and CTR analytics. |
| **Operations**| Fresh Start Platform Reset| **Development** | Truncates mock orders, payment logs, and resets metrics for end-to-end testing. |

---

## 📖 REST API Reference

### Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/register` | Public | Register a new Customer, Restaurant Owner, or Delivery Partner |
| `POST` | `/login` | Public | Authenticate user and issue JWT token pair |
| `POST` | `/refresh` | Public | Rotate and issue a fresh access token |
| `GET` | `/me` | Authenticated | Retrieve profile details and role metadata of current session |

### Restaurants & Catalog (`/api/restaurants`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Public | List restaurants with search, cuisine, rating, sort, and geo-coordinates |
| `GET` | `/:id` | Public | Retrieve detailed restaurant info with full categorized menu structure |
| `POST` | `/menu` | Restaurant | Add a new dish to the restaurant catalog |
| `PUT` | `/menu/:id` | Restaurant | Update dish details, pricing, veg/non-veg status, and availability |
| `DELETE` | `/menu/:id` | Restaurant | Remove a dish from the menu |
| `GET` | `/:restaurantId/categories` | Public | List categories associated with a restaurant |
| `POST` | `/categories` | Restaurant | Create a new menu category |

### Orders & Tracking (`/api/orders`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/` | Customer | Create a new order with server-side price & coupon recalculation |
| `POST` | `/verify` | Customer | Cryptographically verify Razorpay payment and confirm order |
| `GET` | `/customer` | Customer | Retrieve full order history for the authenticated customer |
| `GET` | `/restaurant` | Restaurant | Retrieve active and historical orders for the merchant |
| `GET` | `/:id` | Authenticated | Fetch comprehensive details and live status for a specific order |
| `PUT` | `/:id/status` | Authorized | Advance order through the state machine |

### Payments (`/api/payments`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/webhook` | Razorpay | Ingest payment capture, authorization, and refund webhooks |
| `POST` | `/test/create` | Authenticated | Execute internal test payment simulation (when `PAYMENT_MODE=test`) |

### Administration (`/api/admin`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/restaurants/applications` | Admin | Review pending restaurant partner registration requests |
| `PATCH`| `/restaurants/:id/approve` | Admin | Approve merchant and invalidate Redis catalog cache |
| `PATCH`| `/restaurants/:id/reject` | Admin | Reject merchant with explicit reason feedback |
| `PATCH`| `/restaurants/:id/suspend` | Admin | Suspend merchant access and unlist from discovery |
| `PATCH`| `/restaurants/:id/reactivate`| Admin | Reactivate suspended merchant |
| `GET` | `/delivery-partners/applications`| Admin | Review pending delivery rider verification requests |
| `PATCH`| `/delivery-partners/:id/approve` | Admin | Approve rider for delivery dispatches |
| `POST` | `/coupons` | Admin | Issue promotional discount coupons |
| `POST` | `/reset-data` | Admin | Truncate test transaction activity and reset operational metrics |

### Marketing & Banners (`/api/banners`, `/api/sponsors`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/banners` | Public | Fetch active promotional banners filtered by placement |
| `POST` | `/admin/banners/:id/impression` | Public | Record anonymous impression metric |
| `POST` | `/admin/banners/:id/click` | Public | Record banner click and redirect engagement |
| `GET` | `/admin/banners/analytics` | Admin | Fetch aggregate CTR, impressions, and engagement metrics |

---

## 👥 Demo Credentials & Seed Accounts

When you run `npm run seed` in the `server` directory, the database is populated with ready-to-test accounts. **All seed accounts share the default password:** `password123`.

| Role | Email | Password | Pre-configured Details |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@blyzo.com` | `password123` | Full access to approval queues, campaigns, metrics & resets |
| **Customer** | `customer@gmail.com` | `password123` | Pre-loaded address: Bengaluru, order history |
| **Customer (Alt)** | `ankit@upi.com` | `password123` | Customer profile for payment testing |
| **Delivery Rider** | `rider1@blyzo.com` | `password123` | Vehicle: Bike (`KA-01-EH-1234`), Status: `ONLINE`, 4.8 Rating |
| **Delivery Rider** | `rider2@blyzo.com` | `password123` | Vehicle: Bike (`KA-03-MX-8888`), Status: `ONLINE` |
| **Restaurant Owner** | `owner1@blyzo.com` | `password123` | Spice Route (20+ dishes, categorized menu) |
| **Restaurant Owner** | `owner2@blyzo.com` | `password123` | Biryani Zone (Full North Indian & Biryani menu) |
| **Restaurant Owner** | `owner3@blyzo.com` | `password123` | Pizza Corner (Pizzas, Starters, Beverages) |

*(Seed script creates 20 pre-populated restaurant merchants with menus and categories.)*

---

## 🔐 Environment Configuration

### Backend Configuration (`server/.env`)
Create a `.env` file in the `server/` directory (or copy from `server/.env.example`):

```ini
# Server Setup
PORT=5000
NODE_ENV=development

# MongoDB Connection
MONGODB_URI=mongodb://localhost:27017/blyzo

# Redis Cache & Geospatial
REDIS_URL=redis://localhost:6379

# Kafka Broker
KAFKA_BROKERS=localhost:9092

# JWT Authentication
JWT_SECRET=your_super_secret_jwt_access_key_123!
JWT_REFRESH_SECRET=your_super_secret_jwt_refresh_key_456!

# Payment System (Razorpay Sandbox)
RAZORPAY_KEY_ID=rzp_test_your_key_here
RAZORPAY_KEY_SECRET=your_razorpay_secret_here
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret_here
PAYMENT_MODE=test

# External Services
GOOGLE_MAPS_API_KEY=
CLIENT_URL=http://localhost:5173
ENABLE_DATA_RESET=true
```

### Frontend Configuration (`client/.env`)
Create a `.env` file in the `client/` directory:

```ini
VITE_PAYMENT_MODE=test
```

---

## 🏃 Installation & Local Setup

### Prerequisites
- **Node.js** v18.0.0 or higher
- **npm** v9.0.0 or higher
- **MongoDB** Community Server running locally on port 27017 (or MongoDB Atlas URI)
- *(Optional)* **Redis** on port 6379 (In-memory fallback activates automatically if unavailable)
- *(Optional)* **Apache Kafka** on port 9092 (Mock fallback activates automatically if unavailable)

### 1. Clone the Repository
```bash
git clone https://github.com/ankitojha298/blyzo-food-grocery-platform.git
cd blyzo-food-grocery-platform
```

### 2. Backend Installation & Seed
```bash
# Navigate to server directory
cd server

# Install dependencies
npm install

# Seed the database with demo restaurants, categories, dishes, riders, and admin
npm run seed

# Launch the development server (with nodemon live-reload)
npm run dev
```
*Backend runs on: [http://localhost:5000](http://localhost:5000)*

### 3. Frontend Installation & Launch
Open a second terminal window:
```bash
# Navigate to client directory
cd client

# Install dependencies
npm install

# Start the Vite development server
npm run dev
```
*Frontend runs on: [http://localhost:5173](http://localhost:5173)*

---

## 🧪 Automated Testing & Builds

### Run Backend Integration Tests
```bash
cd server
npm run test
```
*Executes comprehensive Jest test suites covering authentication, RBAC authorization rules, order state machine validations, and payment handlers.*

### Validate Client Production Build
```bash
cd client
npm run build
```
*Runs the Vite & Rollup production compiler, ensuring TypeScript/JSX types, Tailwind styles, and bundle chunks compile cleanly without warnings.*

---

## 📷 Screenshots

| Customer Marketplace & Mode Switch | Order Tracking & Live Telemetry |
| :---: | :---: |
| *Screenshots coming soon* | *Screenshots coming soon* |

| Restaurant Kanban Dashboard | Delivery Rider Task Stepper |
| :---: | :---: |
| *Screenshots coming soon* | *Screenshots coming soon* |

| Admin Management & Approvals | Analytics & Revenue Ledger |
| :---: | :---: |
| *Screenshots coming soon* | *Screenshots coming soon* |

*(Place screenshots in `docs/screenshots/` and update references as needed.)*

---

## 🔮 Future Roadmap

- [ ] **AI-Powered Recommendations**: Contextual meal suggestions based on customer ordering frequency and time of day.
- [ ] **Dynamic Surge Pricing**: Real-time delivery fee adjustment based on weather, rider supply, and order demand density.
- [ ] **Native Mobile Apps**: Cross-platform React Native clients for Delivery Partners with background GPS telemetry.
- [ ] **Microservices Decomposition**: Modular decoupling of the Order and Payment services using Docker & Kubernetes.
- [ ] **Elasticsearch Integration**: Sub-millisecond full-text search across restaurant menus and grocery inventory.

---

## 📄 License & Credits

Distributed under the MIT License. See `LICENSE` for more information.

Developed with ❤️ by **[Ankit Ojha](https://github.com/ankitojha298)**.
