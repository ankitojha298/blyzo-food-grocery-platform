# BLYZO
### Production-Style Food & Grocery Delivery Platform

**BLYZO** is a portfolio-grade, high-performance food delivery and logistics platform inspired by the engineering of modern apps like Swiggy/Zomato and real-time mapping systems like Uber. Designed as a production-quality startup codebase, it demonstrates clean architecture, multi-role dashboards, geospatial query routing, distributed locks, and real-time synchronization.

> **Tagline:** Food. Fast. Fresh.

---

## 🚀 Tech Stack
- **Frontend**: React, Redux Toolkit, Tailwind CSS, Leaflet Maps
- **Backend**: Node.js, Express, Socket.IO, BullMQ, Kafka
- **Database & Cache**: MongoDB (Mongoose ODM), Redis (Cache, Geospatial, Distributed Locks)
- **Payment Gateway**: Razorpay Integration (Live & Simulated Sandbox environments)
- **Reverse Proxy**: Nginx (configured for routing)

---

## 🛠️ Feature Classification & Status

| Feature Area | Sub-feature | Environment Status | Details |
| :--- | :--- | :--- | :--- |
| **Authentication** | JWT Access & Refresh Tokens | **Production** | HTTP-only cookie tokens, RBAC permissions check. |
| **Geo-Matching** | Nearest Rider Assignment | **Production** | Redis Geospatial lookup (`GEOSEARCH`) and lock patterns. |
| **Payments** | Live Razorpay Sandbox | **Production** | Signature validation & webhooks. |
| **Payments** | Simulated Test Payment Mode | **Test/Simulated** | Full mock checkout UI with manual transaction status control. |
| **Communications** | Real-time Sockets | **Production** | Direct dispatch updates to restaurant/rider panels. |
| **Messaging & Queues** | BullMQ & Kafka workers | **Production** | Handlers for processing notifications and task workflows. |
| **Background Services** | Local Graceful Fallbacks | **Development** | In-memory fallbacks when Redis/Kafka/SMTP services are offline. |

---

## 🖥️ System Modules & Dashboards

### 👨‍💻 Customer System
- **Location Selector**: Geo-location searching for catalog matching.
- **Unified Shopping Cart**: Order multiple items, apply promo codes, and verify prices.
- **Order Tracking Panel**: Leaflet map displaying real-time coordinate updates from delivery riders.
- **Feedback & Review System**: Star ratings and comment logs for completed deliveries.

### 🍳 Restaurant & Grocery System
- **Live Kanban Board**: Live order request states: `NEW`, `CONFIRMED`, `PREPARING`, `READY`, `COMPLETED`.
- **Menu/Catalog Management**: Add, update, and delete menu items or stock categories.
- **Preferred Rider Pool**: Invite online riders to join dedicated express delivery teams.
- **Analytics & Settings**: Real-time sales charts, revenue metrics, and shop profile image uploads.

### 🚴 Delivery Partner System
- **Availability Toggle**: Switch status between `ONLINE` and `OFFLINE`.
- **Task Dispatch Panel**: Real-time popups with payout, distance, pickup address, and destination maps.
- **Interactive Stepper**: Smooth task lifecycle buttons: "Start Pickup", "Food Picked Up", "Confirm Delivered".
- **Earnings Summary**: Transparent tracking of deliveries, payout fees, and average rating reviews.

### 🛡️ Admin Management System
- **SaaS Metrics Summary**: Total users, partner registrations, active orders, and live system configs.
- **Operation Approvals**: Review pending restaurant and rider signups to approve/reject/suspend.
- **Promotional Campaigns**: Create promo codes, specify discount types (flat/percentage), caps, and expiry dates.
- **Marketing Banners**: Upload and target banners for placement areas (`HOME_HERO`, `FOOD_HOME`, `GROCERY_HOME`).
- **Interactive Simulator**: Single-click platform resets to truncate histories for clean testing.

---

## 📡 Core System Architecture

### 1. Unified Reverse Proxy & Real-time Flow
```mermaid
graph TD
    Client[React Frontend] <-->|HTTPS / REST| Nginx[Nginx Reverse Proxy]
    Client <-->|WebSockets| SocketIO[Socket.IO Gateway]
    Nginx --> Express[Express API Instances]
    Express <--> MongoDB[(MongoDB Database)]
    Express <--> Redis[(Redis Cache / Geo / Locks)]
    Express --> BullMQ[BullMQ Job Queues]
    Express --> Kafka[Kafka Message Broker]
    Kafka --> KafkaConsumers[Kafka Consumers]
    BullMQ --> Workers[BullMQ Background Workers]
```

### 2. Strict State Machine Verification
Order flows transition securely through validated state structures:
```mermaid
stateDiagram-v2
    [*] --> PLACED
    PLACED --> PAYMENT_FAILED: Payment Verification Fails
    PLACED --> RESTAURANT_REJECTED: Restaurant Declines
    PLACED --> CONFIRMED: Payment Verified & Restaurant Accepts
    CONFIRMED --> PREPARING
    PREPARING --> READY_FOR_PICKUP
    READY_FOR_PICKUP --> RIDER_ASSIGNED: Geospatial Match
    RIDER_ASSIGNED --> PICKED_UP
    PICKED_UP --> OUT_FOR_DELIVERY
    OUT_FOR_DELIVERY --> DELIVERED
    OUT_FOR_DELIVERY --> DELIVERY_FAILED: Rider Cancel/Timeout
    
    CONFIRMED --> CANCELLED: Customer Cancellation
    RESTAURANT_REJECTED --> CANCELLED
    DELIVERY_FAILED --> CANCELLED
```

---

## 📷 Screenshots
*Screenshots coming soon.* Place dashboard images inside [docs/screenshots/](file:///c:/Users/Ankit/Desktop/food%20delivery%20app/docs/screenshots/) to link them here.

---

## 🔑 Environment Setup

Create a `.env` configuration template in the `server/` subdirectory:
```text
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/blyzo
REDIS_URL=redis://localhost:6379
KAFKA_BROKERS=localhost:9092
JWT_SECRET=super_secret_jwt_access_token_key_123!
JWT_REFRESH_SECRET=super_secret_jwt_refresh_token_key_456!
RAZORPAY_KEY_ID=your_razorpay_key
RAZORPAY_KEY_SECRET=your_razorpay_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
CLIENT_URL=http://localhost:5173
ENABLE_DATA_RESET=true
```

Create a `.env` in the `client/` subdirectory:
```text
VITE_PAYMENT_MODE=test
```

---

## 🏃 Running Locally

### Prerequisites
- Node.js (v18+)
- MongoDB Community Server
- Redis (optional, in-memory fallback enabled)
- Kafka (optional, mock consumer fallback enabled)

### 1. Backend Server Setup
```bash
cd server
npm install
npm run seed  # Pre-populates database with demo restaurants & menu catalogs
npm run dev   # Starts Node server on port 5000
```

### 2. Frontend Setup
```bash
cd client
npm install
npm run dev   # Launches React application on port 5173
```

### 3. Automated Test Runner
```bash
cd server
npm run test  # Triggers comprehensive RBAC, Order flow, and auth integration tests
```

---

## 📈 Future Improvements
- **Live GPS Tracking**: Integrate high-accuracy background worker telemetry on rider mobile apps.
- **Machine Learning Route Optimization**: Calculate shortest pathways dynamically using traffic histories.
- **Decoupled Serverless Deployment**: Migrate monolithic services into scalable microservice functions on AWS/GCP.
