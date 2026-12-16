"""Verdict (TRS §4.7, FR-15).

Deviation from TRS: the RI test uses the *worst* strip's median RI, so one good
strip cannot hide a bad one. With a single strip this equals the TRS rule.
Coverage gaps (also FAIL) are added in build step 7.
"""
from dataclasses import dataclass

from analysis.segment import Strip
from analysis.types import Reason
from config import Settings, settings

PASS, MARGINAL, FAIL, RETAKE = "PASS", "MARGINAL", "FAIL", "RETAKE"


@dataclass(frozen=True)
class Verdict:
    verdict: str
    reasons: list[Reason]


def decide(quality: list[Reason], strips: list[Strip], cfg: Settings = settings) -> Verdict:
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
        return Verdict(PASS, [Reason("ri_ok", f"Reflectivity {ri:.0%} of new tape", p)])
    if ri >= cfg.T_FAIL:
        return Verdict(MARGINAL, [Reason("ri_marginal",
                                         f"Reflectivity {ri:.0%} of new tape (below {cfg.T_PASS:.0%})", p)])
    return Verdict(FAIL, [Reason("ri_below_fail",
                                 f"Reflectivity {ri:.0%} of new tape (below {cfg.T_FAIL:.0%})", p)])
