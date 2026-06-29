"""
main.py — CivicEye FastAPI Application (Phase 2)
New in Phase 2:
  - PostGIS ST_DWithin spatial deduplication (30m radius)
  - upvote_count increment on duplicates
  - evidence_gallery threading for corroborating photos
  - is_duplicate flag in responses
"""

from __future__ import annotations
import logging
import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Optional

from fastapi import (
    FastAPI, File, Form, HTTPException,
    UploadFile, Depends, status
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db, init_db
from app.models import Report, User
from app.schemas import (
    FrontendConfig, ReportListResponse,
    ReportResponse, UserCreate, UserResponse
)
from app.services.gemini_service import analyze_civic_issue

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
settings = get_settings()

UPLOAD_DIR = "/tmp/civiceye_uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

DEDUP_RADIUS_METERS = 30   # PostGIS proximity threshold


# ---------------------------------------------------------------------------
# Lifespan
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initialising database …")
    init_db()
    # Add Phase 2 columns if they don't exist yet (safe migration)
    _run_migrations()
    logger.info("Database ready.")
    yield


def _run_migrations():
    """
    Idempotent column additions for Phase 2.
    Runs ALTER TABLE only if the column is missing — safe to call on every start.
    """
    from app.database import engine
    migrations = [
        "ALTER TABLE reports ADD COLUMN IF NOT EXISTS upvote_count INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE reports ADD COLUMN IF NOT EXISTS evidence_gallery JSONB NOT NULL DEFAULT '[]'::jsonb",
    ]
    with engine.connect() as conn:
        for sql in migrations:
            conn.execute(text(sql))
        conn.commit()
    logger.info("Phase 2 migrations applied.")


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(
    title="CivicEye API",
    version="2.0.0",
    description="AI-powered hyperlocal civic issue reporting — Phase 2",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS if settings.ALLOWED_ORIGINS else ["*"],
    allow_origin_regex=r"https://.*\.run\.app",  # Auto-allow all Cloud Run domains
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _save_image(image_bytes: bytes, filename_hint: str) -> str:
    """Persist image bytes to local storage and return the URL path."""
    ext      = filename_hint.rsplit(".", 1)[-1] if "." in filename_hint else "jpg"
    filename = f"{uuid.uuid4().hex}.{ext}"
    path     = os.path.join(UPLOAD_DIR, filename)
    with open(path, "wb") as f:
        f.write(image_bytes)
    return f"/uploads/{filename}"


def _find_duplicate(db: Session, category: str, latitude: float, longitude: float) -> Optional[Report]:
    """
    PostGIS spatial deduplication query.
    Returns the nearest open report of the same category within DEDUP_RADIUS_METERS,
    or None if no duplicate exists.

    ST_DWithin on GEOGRAPHY columns uses metres automatically.
    """
    row = db.execute(
        text("""
            SELECT id
            FROM   reports
            WHERE  category = :category
              AND  status   != 'Resolved'
              AND  ST_DWithin(
                       location,
                       ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
                       :radius
                   )
            ORDER BY ST_Distance(
                       location,
                       ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography
                     ) ASC
            LIMIT 1
        """),
        {"category": category, "lat": latitude, "lng": longitude, "radius": DEDUP_RADIUS_METERS},
    ).fetchone()

    if row is None:
        return None
    return db.query(Report).filter(Report.id == row[0]).first()


def _report_to_response(report: Report, is_duplicate: bool = False) -> ReportResponse:
    """Convert ORM model → Pydantic response, injecting the is_duplicate flag."""
    data = ReportResponse.model_validate(report)
    data.is_duplicate = is_duplicate
    return data


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------
@app.get("/health", tags=["System"])
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        db_ok = "ok"
    except Exception as e:
        db_ok = f"error: {e}"
    return {"status": "ok", "database": db_ok, "version": "2.0.0", "dedup_radius_m": DEDUP_RADIUS_METERS}


@app.get("/api/config", response_model=FrontendConfig, tags=["System"])
def get_frontend_config():
    return FrontendConfig()


# ---------------------------------------------------------------------------
# POST /api/reports/submit  — Phase 2 core endpoint
# ---------------------------------------------------------------------------
@app.post(
    "/api/reports/submit",
    response_model=ReportResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Reports"],
    summary="Submit a civic issue — runs spatial deduplication before creating a new pin",
)
async def submit_report(
    image:     UploadFile        = File(...),
    audio:     Optional[UploadFile] = File(None),
    latitude:  float             = Form(...),
    longitude: float             = Form(...),
    user_id:   Optional[int]     = Form(None),
    db:        Session           = Depends(get_db),
):
    # ── 1. Read media ──────────────────────────────────────────────────────
    image_bytes = await image.read()
    image_mime  = image.content_type or "image/jpeg"

    audio_bytes, audio_mime = None, None
    if audio:
        audio_bytes = await audio.read()
        audio_mime  = audio.content_type or "audio/wav"

    # ── 2. Gemini analysis (always runs — we need the category first) ──────
    try:
        analysis = await analyze_civic_issue(
            image_bytes=image_bytes,
            image_mime=image_mime,
            audio_bytes=audio_bytes,
            audio_mime=audio_mime,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    # Rejected by AI — don't create anything
    if not analysis.is_verified:
        raise HTTPException(
            status_code=422,
            detail={
                "is_verified": False,
                "rejection_reason": analysis.rejection_reason,
                "message": "Image does not show a verifiable public infrastructure issue.",
            },
        )

    # ── 3. Spatial deduplication ───────────────────────────────────────────
    duplicate = _find_duplicate(db, analysis.category, latitude, longitude)

    # ── SCENARIO B: Duplicate found ────────────────────────────────────────
    if duplicate is not None:
        logger.info(
            "Duplicate detected — report #%s is within %dm. Upvoting instead of creating new pin.",
            duplicate.id, DEDUP_RADIUS_METERS,
        )

        # Save the corroborating image
        image_url = _save_image(image_bytes, image.filename or "image.jpg")

        # Append to evidence gallery
        gallery   = list(duplicate.evidence_gallery or [])
        gallery.append({
            "url":          image_url,
            "submitted_at": datetime.now(timezone.utc).isoformat(),
        })
        duplicate.evidence_gallery = gallery
        duplicate.upvote_count     = (duplicate.upvote_count or 1) + 1

        # Award XP to confirming user
        if user_id:
            user = db.query(User).filter(User.id == user_id).first()
            if user:
                user.xp_points += 5   # Confirmation XP (less than original report)

        db.commit()
        db.refresh(duplicate)
        logger.info("Report #%s now has %d upvotes.", duplicate.id, duplicate.upvote_count)
        return _report_to_response(duplicate, is_duplicate=True)

    # ── SCENARIO A: New unique issue ───────────────────────────────────────
    logger.info("No duplicate found. Creating new report for category=%s.", analysis.category)

    image_url = _save_image(image_bytes, image.filename or "image.jpg")
    wkt_point = f"POINT({longitude} {latitude})"

    report = Report(
        user_id          = user_id,
        is_verified      = analysis.is_verified,
        rejection_reason = analysis.rejection_reason,
        category         = analysis.category,
        severity         = analysis.severity,
        urgency_score    = analysis.urgency_score,
        visual_summary   = analysis.visual_summary,
        image_url        = image_url,
        evidence_gallery = [],
        location         = wkt_point,
        latitude         = latitude,
        longitude        = longitude,
        upvote_count     = 1,
        status           = "Reported",
    )

    # Award XP to original reporter
    if user_id:
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            user.xp_points += 10

    db.add(report)
    db.commit()
    db.refresh(report)
    logger.info("Created new report #%s.", report.id)
    return _report_to_response(report, is_duplicate=False)


# ---------------------------------------------------------------------------
# GET /api/reports
# ---------------------------------------------------------------------------
@app.get(
    "/api/reports",
    response_model=ReportListResponse,
    tags=["Reports"],
)
def list_reports(
    status_filter: Optional[str] = None,
    category:      Optional[str] = None,
    db:            Session       = Depends(get_db),
):
    query = db.query(Report)
    if status_filter:
        query = query.filter(Report.status == status_filter)
    if category:
        query = query.filter(Report.category == category)

    reports = query.order_by(Report.created_at.desc()).all()
    return ReportListResponse(
        total=len(reports),
        reports=[_report_to_response(r) for r in reports],
    )


# ---------------------------------------------------------------------------
# PATCH /api/reports/{id}/status
# ---------------------------------------------------------------------------
@app.patch(
    "/api/reports/{report_id}/status",
    response_model=ReportResponse,
    tags=["Reports"],
)
def update_report_status(
    report_id:  int,
    new_status: str  = Form(...),
    db:         Session = Depends(get_db),
):
    allowed = {"Reported", "Verified", "In Progress", "Resolved"}
    if new_status not in allowed:
        raise HTTPException(status_code=400, detail=f"Status must be one of {allowed}")

    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    report.status = new_status
    db.commit()
    db.refresh(report)
    return _report_to_response(report)


# ---------------------------------------------------------------------------
# Users
# ---------------------------------------------------------------------------
@app.post("/api/users", response_model=UserResponse, status_code=201, tags=["Users"])
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.id == payload.username).first():
        raise HTTPException(status_code=409, detail="Username taken")
    user = User(username=payload.username)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.get("/api/users/{user_id}", response_model=UserResponse, tags=["Users"])
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


# ---------------------------------------------------------------------------
# GET /api/reports/analytics  — Phase 3 municipal dashboard endpoint
# ---------------------------------------------------------------------------
@app.get("/api/reports/analytics", tags=["Analytics"])
def get_analytics(db: Session = Depends(get_db)):
    from sqlalchemy import func, case

    all_reports = db.query(Report).all()
    total       = len(all_reports)
    resolved    = sum(1 for r in all_reports if r.status == "Resolved")
    active      = total - resolved
    high_urgency = sum(1 for r in all_reports if r.urgency_score >= 4 and r.status != "Resolved")

    # Category breakdown
    category_counts = {}
    for r in all_reports:
        category_counts[r.category] = category_counts.get(r.category, 0) + 1

    # Severity breakdown
    severity_counts = {"low": 0, "medium": 0, "high": 0}
    for r in all_reports:
        if r.severity in severity_counts:
            severity_counts[r.severity] += 1

    # Status breakdown
    status_counts = {}
    for r in all_reports:
        status_counts[r.status] = status_counts.get(r.status, 0) + 1

    # Total community confirmations (upvotes)
    total_upvotes = sum(r.upvote_count or 1 for r in all_reports)

    # Most active area (highest upvote report)
    top_report = max(all_reports, key=lambda r: r.upvote_count or 1) if all_reports else None

    return {
        "summary": {
            "total_reports":      total,
            "resolved":           resolved,
            "active":             active,
            "high_urgency_open":  high_urgency,
            "resolution_rate":    round((resolved / total * 100) if total else 0, 1),
            "total_confirmations": total_upvotes,
        },
        "by_category": category_counts,
        "by_severity": severity_counts,
        "by_status":   status_counts,
        "top_report":  {
            "id":           top_report.id,
            "category":     top_report.category,
            "upvote_count": top_report.upvote_count,
            "visual_summary": top_report.visual_summary,
        } if top_report else None,
    }


# ---------------------------------------------------------------------------
# GET /api/leaderboard  — Phase 3 gamification
# ---------------------------------------------------------------------------
@app.get("/api/leaderboard", tags=["Gamification"])
def get_leaderboard(db: Session = Depends(get_db), limit: int = 10):
    users = db.query(User).order_by(User.xp_points.desc()).limit(limit).all()
    return [
        {
            "rank":       i + 1,
            "username":   u.username,
            "xp_points":  u.xp_points,
            "level":      _xp_to_level(u.xp_points),
            "badge":      _level_badge(u.xp_points),
        }
        for i, u in enumerate(users)
    ]


def _xp_to_level(xp: int) -> int:
    if xp >= 500: return 10
    if xp >= 300: return 8
    if xp >= 200: return 6
    if xp >= 100: return 4
    if xp >= 50:  return 3
    if xp >= 20:  return 2
    return 1


def _level_badge(xp: int) -> str:
    if xp >= 500: return "🏆 City Guardian"
    if xp >= 300: return "⭐ Street Hero"
    if xp >= 200: return "🥇 Issue Hunter"
    if xp >= 100: return "🥈 Civic Scout"
    if xp >= 50:  return "🥉 Reporter"
    if xp >= 20:  return "🌱 Newcomer"
    return "👋 Recruit"
