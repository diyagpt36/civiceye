from sqlalchemy import (
    Column, Integer, String, Boolean, Text,
    Float, DateTime, ForeignKey, func, JSON
)
from sqlalchemy.orm import relationship
from geoalchemy2 import Geography
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id         = Column(Integer, primary_key=True, index=True)
    username   = Column(String(50), unique=True, nullable=False, index=True)
    xp_points  = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    reports = relationship("Report", back_populates="user")

    def __repr__(self):
        return f"<User id={self.id} username={self.username} xp={self.xp_points}>"


class Report(Base):
    __tablename__ = "reports"

    id               = Column(Integer, primary_key=True, index=True)
    user_id          = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    # AI analysis results
    is_verified      = Column(Boolean, default=True, nullable=False)
    rejection_reason = Column(Text, nullable=True)
    category         = Column(String(50), nullable=False, index=True)
    severity         = Column(String(20), nullable=False)
    urgency_score    = Column(Integer, nullable=False)
    visual_summary   = Column(Text, nullable=False)

    # Media — primary image + evidence gallery (list of URLs stored as JSON)
    image_url        = Column(Text, nullable=False)
    evidence_gallery = Column(JSON, default=list, nullable=False)
    # evidence_gallery stores: [{"url": "/uploads/xyz.jpg", "submitted_at": "ISO timestamp"}]

    # Geospatial
    location         = Column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    latitude         = Column(Float(precision=10), nullable=False)
    longitude        = Column(Float(precision=10), nullable=False)

    # Community engagement
    upvote_count     = Column(Integer, default=1, nullable=False)
    # upvote_count starts at 1 (the original reporter counts as the first confirmation)

    # Lifecycle
    status           = Column(String(20), default="Reported", nullable=False, index=True)
    created_at       = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="reports")

    def __repr__(self):
        return (
            f"<Report id={self.id} category={self.category} "
            f"upvotes={self.upvote_count} urgency={self.urgency_score}>"
        )
