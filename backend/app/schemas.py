from __future__ import annotations
from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field, field_validator


# ---------------------------------------------------------------------------
# Gemini structured-output schema
# ---------------------------------------------------------------------------

class CivicIssueSchema(BaseModel):
    is_verified:      bool            = Field(...)
    rejection_reason: Optional[str]   = Field(None)
    category:         str             = Field(...)
    severity:         str             = Field(...)
    urgency_score:    int             = Field(..., ge=1, le=5)
    visual_summary:   str             = Field(..., max_length=400)

    @field_validator("severity")
    @classmethod
    def validate_severity(cls, v: str) -> str:
        allowed = {"low", "medium", "high"}
        if v.lower() not in allowed:
            raise ValueError(f"severity must be one of {allowed}")
        return v.lower()

    @field_validator("category")
    @classmethod
    def validate_category(cls, v: str) -> str:
        allowed = {
            "pothole", "water_leakage", "broken_light",
            "waste_dumping", "damaged_sign", "road_damage",
            "footpath_damage", "other"
        }
        normalized = v.lower().replace(" ", "_")
        return normalized if normalized in allowed else "other"


# ---------------------------------------------------------------------------
# Evidence gallery item
# ---------------------------------------------------------------------------

class EvidenceItem(BaseModel):
    url:          str
    submitted_at: str   # ISO 8601 timestamp string


# ---------------------------------------------------------------------------
# API request / response schemas
# ---------------------------------------------------------------------------

class ReportBase(BaseModel):
    category:        str
    severity:        str
    urgency_score:   int
    visual_summary:  str
    latitude:        float
    longitude:       float
    status:          str = "Reported"


class ReportCreate(ReportBase):
    is_verified:      bool
    rejection_reason: Optional[str]        = None
    image_url:        str
    evidence_gallery: list[EvidenceItem]   = []
    upvote_count:     int                  = 1
    user_id:          Optional[int]        = None


class ReportResponse(ReportBase):
    id:               int
    is_verified:      bool
    rejection_reason: Optional[str]        = None
    image_url:        str
    evidence_gallery: list[EvidenceItem]   = []
    upvote_count:     int
    user_id:          Optional[int]        = None
    created_at:       datetime
    # Phase 2 flag — tells the frontend whether this was a duplicate match
    is_duplicate:     bool                 = False

    model_config = {"from_attributes": True}


class ReportListResponse(BaseModel):
    total:   int
    reports: list[ReportResponse]


# ---------------------------------------------------------------------------
# User schemas
# ---------------------------------------------------------------------------

class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)


class UserResponse(BaseModel):
    id:         int
    username:   str
    xp_points:  int
    created_at: datetime

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Config endpoint
# ---------------------------------------------------------------------------

class FrontendConfig(BaseModel):
    google_maps_api_key: str = ""
