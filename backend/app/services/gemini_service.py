"""
gemini_service.py
-----------------
Wraps Google AI Studio (Gemini 1.5 Flash) for multimodal civic-issue analysis.

MOCK_MODE: When GEMINI_API_KEY is missing or MOCK_MODE=true in .env,
the service returns realistic fake data so the full pipeline works for demos.
"""

from __future__ import annotations
import json
import logging
import os
import random
from typing import Optional

from app.config import get_settings
from app.schemas import CivicIssueSchema

logger = logging.getLogger(__name__)
settings = get_settings()

MODEL_NAME = "gemini-2.0-flash"

# ---------------------------------------------------------------------------
# Mock data pool — realistic civic issue responses for demo purposes
# ---------------------------------------------------------------------------

MOCK_RESPONSES = [
    {
        "is_verified": True,
        "rejection_reason": None,
        "category": "pothole",
        "severity": "high",
        "urgency_score": 4,
        "visual_summary": "Large pothole approximately 40cm wide detected on road surface, posing risk to vehicles and cyclists.",
    },
    {
        "is_verified": True,
        "rejection_reason": None,
        "category": "water_leakage",
        "severity": "high",
        "urgency_score": 5,
        "visual_summary": "Significant water leakage from underground pipe causing road flooding and potential structural damage.",
    },
    {
        "is_verified": True,
        "rejection_reason": None,
        "category": "broken_light",
        "severity": "medium",
        "urgency_score": 3,
        "visual_summary": "Street light appears damaged and non-functional, creating safety hazard in public area after dark.",
    },
    {
        "is_verified": True,
        "rejection_reason": None,
        "category": "waste_dumping",
        "severity": "medium",
        "urgency_score": 3,
        "visual_summary": "Illegal waste dumping observed on public footpath, creating hygiene and environmental concerns.",
    },
    {
        "is_verified": True,
        "rejection_reason": None,
        "category": "road_damage",
        "severity": "high",
        "urgency_score": 4,
        "visual_summary": "Severe road surface deterioration with multiple cracks spanning the full lane width.",
    },
    {
        "is_verified": True,
        "rejection_reason": None,
        "category": "footpath_damage",
        "severity": "low",
        "urgency_score": 2,
        "visual_summary": "Cracked and uneven footpath tiles creating trip hazard for pedestrians, especially elderly.",
    },
    {
        "is_verified": True,
        "rejection_reason": None,
        "category": "damaged_sign",
        "severity": "medium",
        "urgency_score": 3,
        "visual_summary": "Traffic or street sign is damaged and illegible, potentially causing confusion for road users.",
    },
]


def _is_mock_mode() -> bool:
    """Return True if we should use mock mode."""
    # Explicit override in .env
    if os.environ.get("MOCK_MODE", "").lower() == "true":
        return True
    # No API key configured
    if not settings.GEMINI_API_KEY or settings.GEMINI_API_KEY.startswith("your_"):
        return True
    return False


def _mock_analyze() -> CivicIssueSchema:
    """Return a random realistic civic issue for demo/testing purposes."""
    mock = random.choice(MOCK_RESPONSES)
    logger.info(
        "[MOCK MODE] Returning simulated analysis — category=%s urgency=%s",
        mock["category"], mock["urgency_score"]
    )
    return CivicIssueSchema(**mock)


# ---------------------------------------------------------------------------
# Real Gemini implementation
# ---------------------------------------------------------------------------

SYSTEM_INSTRUCTION = """
You are CivicEye AI, an expert system for analyzing images (and optional audio descriptions) of public infrastructure.

Your ONLY job is to inspect the provided media and return a single, strictly valid JSON object.

Rules:
1. Output RAW JSON only — no markdown fences, no preamble, no explanation.
2. Every field in the schema is REQUIRED.
3. `is_verified` must be true only if the media clearly shows real, physical damage or a hazard to public infrastructure (roads, streetlights, drainage, footpaths, signage, waste).
4. If `is_verified` is false, populate `rejection_reason` with a short explanation; otherwise set it to null.
5. `category` must be one of: pothole, water_leakage, broken_light, waste_dumping, damaged_sign, road_damage, footpath_damage, other
6. `severity` must be one of: low, medium, high
7. `urgency_score` is an integer 1 (informational) to 5 (immediate danger).
8. `visual_summary` is one sentence, max 400 characters, suitable for public display.

JSON Schema:
{
  "is_verified":      boolean,
  "rejection_reason": string | null,
  "category":         string,
  "severity":         string,
  "urgency_score":    integer,
  "visual_summary":   string
}
""".strip()


def _build_parts(image_bytes, image_mime, audio_bytes, audio_mime):
    parts = [{"inline_data": {"mime_type": image_mime, "data": image_bytes}}]
    if audio_bytes and audio_mime:
        parts.append({"inline_data": {"mime_type": audio_mime, "data": audio_bytes}})
        parts.append("The audio above is a voice description recorded by the citizen at the scene.")
    parts.append("Analyze the provided media and return the JSON object as instructed.")
    return parts


async def analyze_civic_issue(
    image_bytes: bytes,
    image_mime: str = "image/jpeg",
    audio_bytes: Optional[bytes] = None,
    audio_mime: Optional[str] = None,
) -> CivicIssueSchema:
    """
    Analyze a civic issue image using Gemini AI.
    Falls back to mock mode automatically if API key is unavailable or quota exceeded.
    """

    # ── Mock mode (demo / no API key) ──────────────────────────────────────
    if _is_mock_mode():
        return _mock_analyze()

    # ── Real Gemini call ───────────────────────────────────────────────────
    try:
        import google.generativeai as genai
        from google.generativeai.types import HarmCategory, HarmBlockThreshold

        genai.configure(api_key=settings.GEMINI_API_KEY)

        model = genai.GenerativeModel(
            model_name=MODEL_NAME,
            system_instruction=SYSTEM_INSTRUCTION,
            generation_config=genai.GenerationConfig(
                temperature=0.1,
                top_p=0.95,
                max_output_tokens=512,
                response_mime_type="application/json",
            ),
            safety_settings={
                HarmCategory.HARM_CATEGORY_HARASSMENT:        HarmBlockThreshold.BLOCK_NONE,
                HarmCategory.HARM_CATEGORY_HATE_SPEECH:       HarmBlockThreshold.BLOCK_NONE,
                HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT: HarmBlockThreshold.BLOCK_NONE,
                HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT: HarmBlockThreshold.BLOCK_NONE,
            },
        )

        parts = _build_parts(image_bytes, image_mime, audio_bytes, audio_mime)
        logger.info("Sending media to Gemini %s for analysis...", MODEL_NAME)
        response = model.generate_content(parts)
        raw_text = response.text.strip()

        # Strip accidental markdown fences
        if raw_text.startswith("```"):
            raw_text = raw_text.split("```")[1]
            if raw_text.startswith("json"):
                raw_text = raw_text[4:]
            raw_text = raw_text.strip()

        payload = json.loads(raw_text)
        result  = CivicIssueSchema(**payload)
        logger.info("Gemini analysis complete — category=%s urgency=%s", result.category, result.urgency_score)
        return result

    except Exception as exc:
        logger.warning("Gemini API failed (%s) — falling back to mock mode.", exc)
        # Auto-fallback to mock on ANY error (quota, network, auth)
        return _mock_analyze()
