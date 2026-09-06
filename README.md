# 🎯 Mock Interview Platform

A full-stack **AI-powered mock interview platform** built with **Angular 17 + Spring Boot microservices**.

![Java](https://img.shields.io/badge/Java-17-orange?logo=java)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.2-green?logo=spring)
![Angular](https://img.shields.io/badge/Angular-17-red?logo=angular)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-blue?logo=postgresql)
![Redis](https://img.shields.io/badge/Redis-7-red?logo=redis)
![Docker](https://img.shields.io/badge/Docker-Compose-blue?logo=docker)

---

## ✨ Features

- 🔐 **JWT Authentication** — register, login, refresh tokens
- 📋 **Timed Mock Interviews** — 15, 30, 45, 60, 90 minute sessions
- 💻 **80+ Randomized Questions** — every session is different!
  - Easy / Medium / Hard **coding problems** with real test cases
  - **Java & Spring Boot** deep-dive theory questions
  - **System Design** challenges (URL shortener, rate limiter, chat system…)
  - **DSA Theory** (Big-O, graph algorithms, DP, hash tables…)
  - **Behavioral / HR** questions (STAR method)
- ▶️ **Live Code Execution** — Run code against visible test cases (via Piston API)
- ✅ **Submit & Score** — run all hidden test cases, see pass/fail verdict
- 📝 **Theory Answer Panel** — text area for conceptual questions with word count
- 🔄 **Sequential Flow** — Next Question → progress bar → Finish Interview
- 🤖 **AI Interviewer Chat** — real-time coaching and feedback
- 🎥 **Video Panel** — embedded Jitsi Meet for live video sessions
- 🎨 **Whiteboard** — Excalidraw integration for system design
- 📊 **Reports** — session score summary and recommendations

---

## 🏗️ Architecture

```
mock-interview-platform/
├── backend/
│   ├── api-gateway/          # Spring Cloud Gateway  (:8080)
│   ├── auth-service/         # JWT auth              (:8081)
│   ├── interview-service/    # Interview management  (:8082)
│   ├── session-service/      # WebSocket sessions    (:8083)
│   ├── scoring-service/      # Code execution + AI   (:8084)
│   ├── reporting-service/    # Reports & analytics   (:8085)
│   └── db/                   # Flyway SQL migrations
├── mock-interview-frontend/  # Angular 17 standalone app
├── docker-compose.yml        # PostgreSQL + Redis
├── start.sh                  # One-command startup
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites
- **Docker Desktop** (for PostgreSQL + Redis)
- **Java 17** (Temurin recommended)
- **Node.js 18+** and **npm**
- **Maven 3.8+**

### 1. Clone & Start

```bash
git clone https://github.com/YOUR_USERNAME/mock-interview-platform.git
cd mock-interview-platform

# Start everything with one command
chmod +x start.sh && ./start.sh
```

> Make sure **Docker Desktop is running** before executing the script.

### 2. Open the App

| URL | Description |
|-----|-------------|
| http://localhost:4200 | Angular Frontend |
| http://localhost:8081 | Auth Service API |
| http://localhost:8082 | Interview Service API |

### 3. Demo Credentials

| Email | Password | Role |
|-------|----------|------|
| `demo@interviewai.dev` | `demo1234` | Candidate |
| `admin@interviewai.dev` | `Admin@123` | Admin |

---

## 🧪 Question Bank

| Category | Count | Topics |
|----------|-------|--------|
| 💻 Easy Coding | 14 | Two Sum, FizzBuzz, Palindrome, Prime check… |
| 💻 Medium Coding | 12 | Kadane's, Valid Parentheses, BFS/DFS, Sliding Window… |
| 💻 Hard Coding | 6 | Trapping Water, Edit Distance, Median Two Arrays… |
| 📝 Java Theory | 15 | OOP, Generics, GC, Concurrency, Design Patterns… |
| 📝 Spring Theory | 10 | IoC, JPA, Security, AOP, WebFlux, Testing… |
| 📝 System Design | 8 | URL Shortener, Rate Limiter, Chat, CDN, Search… |
| 📝 DSA Theory | 8 | Big-O, Graphs, DP, Sorting, Hash Tables… |
| 📝 Behavioral | 8 | STAR method, conflict, strengths, why this job… |
| **Total** | **81** | |

Questions are **randomly shuffled every session** — no two interviews are the same!

---

## ⚙️ Manual Setup (without start.sh)

```bash
# 1. Start infrastructure
docker compose up -d postgres redis

# 2. Start each backend service (in separate terminals)
cd backend/auth-service && mvn spring-boot:run
cd backend/interview-service && mvn spring-boot:run
cd backend/session-service && mvn spring-boot:run
cd backend/scoring-service && mvn spring-boot:run
cd backend/reporting-service && mvn spring-boot:run

# 3. Start frontend
cd mock-interview-frontend && npm install && npm start
```

---

## 🗄️ Database Migrations (Flyway)

| Version | Description |
|---------|-------------|
| V1 | Initial schema (users, interviews, sessions, scores) |
| V2 | Seed questions bank |
| V3 | Demo users (demo + admin) |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Angular 17, TypeScript, Monaco Editor, Signals |
| Backend | Spring Boot 3.2, Spring Security, Spring Data JPA |
| Database | PostgreSQL 15, Redis 7, Flyway |
| Auth | JWT (JJWT 0.12), BCrypt |
| Code Execution | Piston API (emkc.org) |
| Video | Jitsi Meet |
| Whiteboard | Excalidraw |
| Infrastructure | Docker Compose |

---

## 📄 License

MIT License — feel free to use, modify, and share.
