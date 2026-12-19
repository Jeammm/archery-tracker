"""Turn per-frame arrow observations into confirmed shots.

A detector reports what it sees in each frame, in face coordinates: for each
arrow, the point to score (where it enters the face) and a key to follow it by
from frame to frame (e.g. the centre of its blob, steadier than the entry point
when parts of the shaft drop in and out). An observation becomes a shot once it
has been seen in CONFIRM_FRAMES frames at about the same place and it is not an
arrow already known; the shot's point is the median of its sightings.
"""
from dataclasses import dataclass, field
from statistics import median

CONFIRM_FRAMES = 3
MAX_MISSED = 1
MATCH_RADIUS = 0.6  # ring widths, between keys of consecutive frames
KNOWN_RADIUS = 0.25  # ring widths


@dataclass
class Observation:
    point: tuple  # face coordinates, ring widths: the point to score
    data: object = None  # detector-specific (blob, confidence, ...)
    key: tuple = None  # face coordinates to follow it by; defaults to point

    def __post_init__(self):
        if self.key is None:
            self.key = self.point


@dataclass
class _Candidate:
    key: tuple
    data: object
    points: list = field(default_factory=list)
    seen: int = 1
    missed: int = 0

    @property
    def point(self):
        return (median(p[0] for p in self.points), median(p[1] for p in self.points))


def _close(a, b, radius):
    return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 <= radius**2


class ShotTracker:
    def __init__(self):
        self.known = []
        self.candidates = []

    def reset(self, known=()):
        """known: keys of arrows to ignore."""
        self.known = list(known)
        self.candidates = []

    def update(self, observations):
        """Feed one frame; returns the observations confirmed as new shots."""
        fresh = [o for o in observations if not any(_close(o.key, k, KNOWN_RADIUS) for k in self.known)]
        matched = set()
        for candidate in self.candidates:
            options = [o for o in fresh if id(o) not in matched and _close(o.key, candidate.key, MATCH_RADIUS)]
            if not options:
                candidate.missed += 1
                continue
            match = min(options, key=lambda o: (o.key[0] - candidate.key[0]) ** 2 + (o.key[1] - candidate.key[1]) ** 2)
            matched.add(id(match))
            candidate.key, candidate.data = match.key, match.data
            candidate.points.append(match.point)
            candidate.seen += 1
            candidate.missed = 0
        for o in fresh:
            if id(o) not in matched:
                self.candidates.append(_Candidate(o.key, o.data, points=[o.point]))

        confirmed = [c for c in self.candidates if c.seen >= CONFIRM_FRAMES and c.missed == 0]
        done = {id(c) for c in confirmed}
        self.candidates = [c for c in self.candidates if c.missed <= MAX_MISSED and id(c) not in done]
        self.known.extend(c.key for c in confirmed)
        return [Observation(c.point, c.data, key=c.key) for c in confirmed]
