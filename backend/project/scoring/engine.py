"""Per-session realtime scorer: frames in, shots out.

    scorer = SessionScorer(get_face("wa_122"))
    scorer.start_end()
    for frame in frames:
        result = scorer.process(frame)   # result.shots holds newly confirmed arrows

The face locator and the arrow detector are separate pieces so a learned model
(e.g. a YOLO keypoint model for face points and arrow entry points) can replace
the colour-zone locator and the change detector without touching the tracker,
the scoring or the worker.
"""
from dataclasses import dataclass, field

import numpy as np

from .arrows import Canonical, ChangeDetector
from .faces import DEFAULT_ARROW_DIAMETER_MM, score_at
from .geometry import RingLocator
from .tracker import Observation, ShotTracker

RELOCK_DISTANCE = 0.15  # ring widths the face must move before the lock follows it
RELOCK_FRAMES = 2
OCCLUDED_END_FRAMES = 6  # ~2 s at 3 fps: someone walked up to the target
MIN_PPU, MAX_PPU = 12, 40


@dataclass
class Shot:
    x: float  # cm from the centre, + right
    y: float  # cm from the centre, + up
    score: int
    is_x: bool
    image_point: tuple  # px in the frame it was confirmed in


@dataclass
class FrameResult:
    state: str  # no_face | ready | scoring | occluded
    shots: list = field(default_factory=list)
    end_suggested: bool = False  # the target stayed blocked: the archers are pulling arrows
    geometry: object = None


class SessionScorer:
    def __init__(self, face, arrow_diameter_mm=DEFAULT_ARROW_DIAMETER_MM, locator=None):
        self.face = face
        self.arrow_diameter_mm = arrow_diameter_mm
        self.locator = locator or RingLocator(face.outer_radius)
        self.tracker = ShotTracker()
        self.geometry = None
        self.canonical = None
        self.detector = None
        self.scoring = False
        self._drift = 0
        self._occluded = 0

    # -------------------------------------------------------------- end control
    def start_end(self):
        """Arrows already in the target are ignored; only new ones are scored."""
        self.scoring = True
        self.tracker.reset()
        self._occluded = 0
        if self.detector:
            self.detector.baseline = None

    def stop_end(self):
        self.scoring = False

    # -------------------------------------------------------------- frames
    def _follow(self, found):
        if found is None:
            return
        if self.geometry is None:
            self.geometry = found
            # The canonical scale is fixed at the first lock so the baseline stays comparable.
            ppu = min(MAX_PPU, max(MIN_PPU, found.ring_px))
            self.canonical = Canonical(self.face.outer_radius + 0.5, ppu)
            self.detector = ChangeDetector(self.canonical)
            return
        if found.distance_to(self.geometry) > RELOCK_DISTANCE:
            self._drift += 1
            if self._drift >= RELOCK_FRAMES:
                # The face moved (phone bumped): compare against a fresh view of it.
                # Arrows already confirmed become part of that view.
                self.geometry, self._drift = found, 0
                if self.detector:
                    self.detector.baseline = self.detector.noise = None
                self.tracker.reset(self.tracker.known)
        else:
            self._drift = 0

    def process(self, frame):
        self._follow(self.locator.locate(frame))
        if self.geometry is None:
            return FrameResult("no_face")
        if not self.scoring:
            self.detector.learn(self.canonical.warp(frame, self.geometry))
            return FrameResult("ready", geometry=self.geometry)

        canon = self.canonical.warp(frame, self.geometry)
        foot = np.array(self.canonical.from_face(*self.geometry.camera_foot(frame.shape)))
        occluded, blobs = self.detector.detect(canon, foot)
        if occluded:
            self._occluded += 1
            return FrameResult("occluded", end_suggested=self._occluded == OCCLUDED_END_FRAMES, geometry=self.geometry)
        self._occluded = 0

        observations = [
            Observation(self.canonical.to_face(*b.entry), b, key=self.canonical.to_face(*b.center)) for b in blobs
        ]
        shots = []
        for confirmed in self.tracker.update(observations):
            self.detector.absorb(canon, confirmed.data.pts)
            shots.append(self._shot(confirmed.point))
        return FrameResult("scoring", shots, geometry=self.geometry)

    def _shot(self, point):
        fx, fy = point
        x_cm, y_cm = fx * self.face.ring_width_cm, fy * self.face.ring_width_cm
        score, is_x = score_at(self.face, x_cm, y_cm, self.arrow_diameter_mm)
        px, py = self.geometry.to_image([point])[0]
        return Shot(round(x_cm, 2), round(y_cm, 2), score, is_x, (round(float(px), 1), round(float(py), 1)))
