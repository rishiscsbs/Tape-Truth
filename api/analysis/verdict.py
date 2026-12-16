"""Verdict (TRS §4.7, FR-15).

Deviation from TRS: the RI test uses the *worst* strip's median RI, so one good
strip cannot hide a bad one. With a single strip this equals the TRS rule.
Coverage gaps longer than MAX_GAP_MM also FAIL (FR-13).
"""
from dataclasses import dataclass

from analysis.coverage import Gap
from analysis.segment import Strip
from analysis.types import Reason
from config import Settings, settings

PASS, MARGINAL, FAIL, RETAKE = "PASS", "MARGINAL", "FAIL", "RETAKE"


@dataclass(frozen=True)
class Verdict:
    verdict: str
    reasons: list[Reason]


def decide(quality: list[Reason], strips: list[Strip], cfg: Settings = settings,
           gaps: list[Gap] | None = None) -> Verdict:
    if quality:
        return Verdict(RETAKE, list(quality))
    if not strips:
        return Verdict(FAIL, [Reason("no_tape", "No reflective tape strip found next to the card")])

    fakes = [s for s in strips if s.counterfeit]
    if fakes:
        reasons = [Reason("possible_counterfeit", "Possible non-retro-reflective (fake) tape",
                          {"ri": round(min(s.ri for s in fakes), 3),
                           "hotspot": any(s.hotspot for s in fakes)})]
        return Verdict(FAIL, reasons)

    ri = min(s.ri for s in strips)
    p = {"ri": round(ri, 3), "t_pass": cfg.T_PASS, "t_fail": cfg.T_FAIL}
    if ri >= cfg.T_PASS:
        v = Verdict(PASS, [Reason("ri_ok", f"Reflectivity {ri:.0%} of new tape", p)])
    elif ri >= cfg.T_FAIL:
        v = Verdict(MARGINAL, [Reason("ri_marginal",
                                      f"Reflectivity {ri:.0%} of new tape (below {cfg.T_PASS:.0%})", p)])
    else:
        v = Verdict(FAIL, [Reason("ri_below_fail",
                                  f"Reflectivity {ri:.0%} of new tape (below {cfg.T_FAIL:.0%})", p)])
    if gaps:
        longest = max(g.len_m for g in gaps)
        gap = Reason("coverage_gap", f"{len(gaps)} gap(s) in the tape, longest {longest * 100:.0f} cm",
                     {"count": len(gaps), "longest_m": round(longest, 3), "max_mm": cfg.MAX_GAP_MM})
        # the failing reason goes first
        return Verdict(FAIL, v.reasons + [gap] if v.verdict == FAIL else [gap] + v.reasons)
    return v
