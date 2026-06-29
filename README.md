# 🏙️ CivicEye — Phase 1

**AI-Powered Hyperlocal Civic Issue Reporting Platform**

Citizens upload a photo → Gemini 1.5 Flash analyzes it → structured report pinned on a live Google Map.

---

## Architecture

```
Browser (React + Vite)
    │  multipart/form-data (image + optional audio + GPS)
    ▼
FastAPI Backend
    ├── google-generativeai  →  Gemini 1.5 Flash (AI Studio)
    │       returns: category, severity, urgency_score, visual_summary
    ├── geoalchemy2          →  PostGIS GEOGRAPHY point
    └── SQLAlchemy           →  PostgreSQL
    
Google Maps JS API  ←  GET /api/reports  (lat/lng + urgency for pin color)
```

---

## Quick Start

### 1. Clone & configure

```bash
git clone <repo>
cd civiceye

# Backend secrets
cp backend/.env.example backend/.env
# → fill in GEMINI_API_KEY and GOOGLE_MAPS_API_KEY

# Frontend (optional — backend serves the key via /api/config)
cp frontend/.env.example frontend/.env
```

### 2. Enable Google Cloud APIs

In [Google Cloud Console](https://console.cloud.google.com):
- **Maps JavaScript API** — for the map dashboard
- **Geocoding API** — for reverse geocoding (Phase 2)

Get a Gemini key at [Google AI Studio](https://aistudio.google.com/app/apikey).

### 3. Run with Docker Compose

```bash
docker compose up --build
```

| Service  | URL                        |
|----------|---------------------------|
| Frontend | http://localhost:5173      |
| Backend  | http://localhost:8000      |
| API Docs | http://localhost:8000/docs |
| DB       | localhost:5432             |

### 4. Local dev (without Docker)

```bash
# Terminal 1 — PostgreSQL (needs PostGIS)
# Use Docker just for the DB:
docker compose up db

# Terminal 2 — Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in keys
uvicorn app.main:app --reload --port 8000

# Terminal 3 — Frontend
cd frontend
npm install
cp .env.example .env
npm run dev
```

---

## API Reference

### `POST /api/reports/submit`

Submit a civic issue report.

**Form fields:**

| Field     | Type   | Required | Description                    |
|-----------|--------|----------|--------------------------------|
| image     | File   | ✅       | JPEG/PNG/WEBP photo            |
| audio     | File   | ❌       | WAV/MP3/WEBM voice description |
| latitude  | float  | ✅       | GPS latitude                   |
| longitude | float  | ✅       | GPS longitude                  |
| user_id   | int    | ❌       | Reporter user ID               |

**Response:**

```json
{
  "id": 1,
  "category": "pothole",
  "severity": "high",
  "urgency_score": 4,
  "visual_summary": "Large pothole approximately 30cm wide blocking the left lane.",
  "is_verified": true,
  "rejection_reason": null,
  "latitude": 25.2854,
  "longitude": 51.531,
  "status": "Reported",
  "image_url": "/uploads/abc123.jpg",
  "created_at": "2025-06-24T10:30:00Z"
}
```

### `GET /api/reports`

Fetch all reports. Optional query params: `status_filter`, `category`.

### `PATCH /api/reports/{id}/status`

Update lifecycle status: `Reported → Verified → In Progress → Resolved`

### `GET /api/config`

Returns `google_maps_api_key` for the frontend (non-secret, restricted key).

### `GET /health`

Health check including DB connectivity.

---

## Map Pin Color Coding

| Urgency Score | Color  | Meaning            |
|---------------|--------|--------------------|
| 1–2           | 🟡 Yellow | Low priority    |
| 3             | 🟠 Amber  | Medium priority |
| 4–5           | 🔴 Red    | High / Critical |

---

## Database Schema

```sql
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE users (
    id         SERIAL PRIMARY KEY,
    username   VARCHAR(50) UNIQUE NOT NULL,
    xp_points  INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE reports (
    id               SERIAL PRIMARY KEY,
    user_id          INT REFERENCES users(id) ON DELETE SET NULL,
    is_verified      BOOLEAN DEFAULT TRUE,
    rejection_reason TEXT,
    category         VARCHAR(50) NOT NULL,
    severity         VARCHAR(20) NOT NULL,
    urgency_score    INT NOT NULL,
    visual_summary   TEXT NOT NULL,
    image_url        TEXT NOT NULL,
    location         GEOGRAPHY(Point, 4326) NOT NULL,
    latitude         DOUBLE PRECISION NOT NULL,
    longitude        DOUBLE PRECISION NOT NULL,
    status           VARCHAR(20) DEFAULT 'Reported',
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## Gemini 1.5 Flash Integration

The `gemini_service.py` sends the image (and optional audio) with a strict system prompt that enforces JSON-only output matching `CivicIssueSchema`. Key settings:

- `temperature: 0.1` — deterministic structured output
- `response_mime_type: "application/json"` — Gemini JSON mode
- Pydantic validation as a second safety net

**Supported categories:** `pothole`, `water_leakage`, `broken_light`, `waste_dumping`, `damaged_sign`, `road_damage`, `footpath_damage`, `other`

---

## Phase 2 Roadmap

- [ ] Google Cloud Storage for image persistence (swap `/tmp`)
- [ ] Geocoding API for human-readable addresses
- [ ] Community upvote / duplicate merging
- [ ] Push notifications via Firebase
- [ ] Gamification — XP, badges, leaderboards
- [ ] Predictive hotspot heatmap (BigQuery ML)
- [ ] WhatsApp/SMS reporting via Twilio
- [ ] Municipal admin dashboard

---

## Tech Stack

| Layer     | Technology                          |
|-----------|-------------------------------------|
| Frontend  | React 18, Vite, @vis.gl/react-google-maps |
| Backend   | FastAPI, SQLAlchemy, Pydantic v2    |
| AI        | Gemini 1.5 Flash via google-generativeai |
| Database  | PostgreSQL 16 + PostGIS 3.4        |
| Container | Docker + Docker Compose             |
