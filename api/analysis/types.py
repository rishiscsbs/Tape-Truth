"""Shared result types for the analysis pipeline."""
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Reason:
    """Machine-readable reason; `code` maps to an i18n string in the UI (NFR-5)."""

    code: str
    message: str  # English fallback
    params: dict = field(default_factory=dict)
