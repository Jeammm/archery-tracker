"""Find arrows that landed since the start of an end.

Works on the "canonical" face image: the frame warped so the face is a circle
of fixed size. That view moves with the target, so a target that sways when an
arrow hits it does not look like a change.

The arrow is the blob that differs from the baseline. Its shaft sticks out
towards the camera's side of the face, so in the canonical view it runs from
the entry hole away from the camera's foot point (see FaceGeometry.camera_foot)
and widens as it goes (perspective, then the fletching). The entry point is the
end of an elongated blob nearest the foot point (the narrower end if that is
unknown), or the centre of a compact blob.
"""
from dataclasses import dataclass

import cv2
import numpy as np

# Per-channel difference (0..255) that counts as a change. It scales with the
# baseline's brightness, so a black shaft still shows over the black zone.
DIFF_THRESHOLD = 40
DIFF_THRESHOLD_DARK = 12
DIFF_RELATIVE = 0.3
OCCLUDED_FRACTION = 0.2  # this much of the face changed: someone is in front of it
MIN_BLOB_AREA = 0.25  # ring widths^2. Synthetic arrows: >= 0.42 even half hidden; compression specks <= 0.15. Calibrate on real footage.
MAX_BLOB_AREA = 3.0
ELONGATED = 2.5  # length/width ratio above which the narrow end is the entry point
# A dark shaft vanishes over the black zone and splits an arrow into pieces.
# Pieces are one arrow if they are close (one archer's arrows land seconds
# apart, so two new arrows rarely show up in the same frame), or if one lies on
# the extension of another's shaft (the fletching always does).
GROUP_GAP = 1.0  # ring widths
AXIS_GAP = 4.0  # ring widths along the shaft
AXIS_OFFSET = 0.5  # ring widths off the shaft line
MIN_PIECE_AREA = 0.01  # ring widths^2
NOISE_RATE = 0.05  # how fast the per-pixel noise floor follows each frame
NOISE_GAIN = 3.0  # a change must stand this far above a pixel's usual flicker
LEARN_MAX_CHANGE = 0.02  # share of the face that may change in a frame still used to learn the flicker
SPECK_GAP = 0.5  # ring widths: how close a piece smaller than MIN_BLOB_AREA must be to join


@dataclass
class Blob:
    entry: tuple  # where the arrow enters the face, canonical px
    center: tuple  # centroid, canonical px: steadier than the entry from frame to frame
    pts: np.ndarray  # the changed pixels, (x, y) canonical px
    area: float  # ring widths^2


class Canonical:
    """Warp between image pixels and a square image of the face."""

    def __init__(self, radius, ppu):
        self.radius = radius  # ring widths shown either side of the centre
        self.ppu = ppu  # canonical pixels per ring width
        self.size = int(round(2 * radius * ppu))
        self.matrix = np.array([[ppu, 0, radius * ppu], [0, -ppu, radius * ppu], [0, 0, 1.0]])
        self.disc = np.zeros((self.size, self.size), np.uint8)
        cv2.circle(self.disc, (self.size // 2, self.size // 2), int((radius - 0.2) * ppu), 255, -1)

    def warp(self, frame, geometry):
        return cv2.warpPerspective(frame, self.matrix @ geometry.H, (self.size, self.size), flags=cv2.INTER_LINEAR)

    def to_face(self, u, v):
        return u / self.ppu - self.radius, self.radius - v / self.ppu

    def from_face(self, x, y):
        return (x + self.radius) * self.ppu, (self.radius - y) * self.ppu


class ChangeDetector:
    def __init__(self, canonical):
        self.canonical = canonical
        self.baseline = None
        self.noise = None  # per pixel: how much it usually flickers against the baseline
        self._kernel_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
        self._kernel_edge = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))

    @staticmethod
    def _prepare(canon):
        return cv2.GaussianBlur(canon, (3, 3), 0)

    def set_baseline(self, canon):
        """Start comparing against this view. The noise floor carries over: the
        same pixels flicker all session long."""
        self.baseline = self._prepare(canon)
        if self.noise is None:
            self.noise = np.zeros(self.baseline.shape[:2], np.float32)
        self._update_threshold()

    def learn(self, canon):
        """Between ends: learn how each pixel flickers from one frame to the next.
        Frames where much has changed (someone at the target) are skipped."""
        prepared = self._prepare(canon)
        if self.baseline is not None and self.noise is not None:
            diff = cv2.absdiff(prepared, self.baseline).max(axis=2).astype(np.float32)
            disc = self.canonical.disc > 0
            if np.count_nonzero(diff[disc] > self.threshold[disc]) < LEARN_MAX_CHANGE * np.count_nonzero(disc):
                self.noise += NOISE_RATE * (diff - self.noise)
        self.set_baseline(canon)

    def _update_threshold(self):
        # The brightest value next to each pixel, not its own: compression ringing
        # along a bright ring edge spills onto the dark side and is not change.
        brightness = cv2.dilate(self.baseline.max(axis=2), self._kernel_edge).astype(np.float32)
        self.threshold = np.clip(DIFF_RELATIVE * brightness, DIFF_THRESHOLD_DARK, DIFF_THRESHOLD)

    def absorb(self, canon, pts, pad=4):
        """Make a confirmed arrow part of the baseline: the band it covers (its
        convex hull, a thin strip along the shaft) and a small margin, so parts of
        it that were faint when it was confirmed do not come back as a new arrow.
        Nothing wider: the next arrow of a tight group often lands right beside it."""
        mask = np.zeros((self.canonical.size, self.canonical.size), np.uint8)
        cv2.fillConvexPoly(mask, cv2.convexHull(pts.astype(np.int32)), 255)
        mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * pad + 1, 2 * pad + 1))) > 0
        self.baseline[mask] = self._prepare(canon)[mask]
        self.noise[mask] = 0  # the arrow's own change is not flicker
        self._update_threshold()

    def detect(self, canon, foot=None):
        """Returns (occluded, blobs). foot: camera foot point, canonical px."""
        if self.baseline is None:
            self.set_baseline(canon)
            return False, []
        diff = cv2.absdiff(self._prepare(canon), self.baseline).max(axis=2).astype(np.float32)
        # Some pixels flicker from frame to frame (compression blocks along a ring
        # edge, sensor noise, light): each learns its own floor. An arrow is a
        # sudden, lasting change and clears it long before the floor catches up.
        threshold = np.maximum(self.threshold, NOISE_GAIN * self.noise)
        self.noise += NOISE_RATE * (diff - self.noise)
        changed = np.where(diff > threshold, 255, 0).astype(np.uint8) & self.canonical.disc
        if cv2.countNonZero(changed) > OCCLUDED_FRACTION * cv2.countNonZero(self.canonical.disc):
            return True, []
        # No opening: it would erase the thin shaft right at the hole. Specks are
        # dropped by area below instead.
        changed = cv2.morphologyEx(changed, cv2.MORPH_CLOSE, self._kernel_close)

        ppu = self.canonical.ppu
        count, labels, stats, _ = cv2.connectedComponentsWithStats(changed)
        pieces = []
        for i in range(1, count):
            x, y, w, h, area = stats[i]
            if area / ppu**2 < MIN_PIECE_AREA:
                continue
            ys, xs = np.nonzero(labels[y : y + h, x : x + w] == i)
            pieces.append(_Piece(np.column_stack([xs + x, ys + y]).astype(np.float64)))

        blobs = []
        for group in _group(pieces, ppu):
            pts = np.vstack([p.pts for p in group])
            area = len(pts) / ppu**2
            if not MIN_BLOB_AREA <= area <= MAX_BLOB_AREA:
                continue
            center = tuple(pts.mean(axis=0))
            blobs.append(Blob(_entry_point(pts, foot), center, pts, area))
        return False, blobs


class _Piece:
    def __init__(self, pts):
        self.pts = pts
        self.mean = pts.mean(axis=0)
        self.lo, self.hi = pts.min(axis=0), pts.max(axis=0)
        self.axis, self.elongation = _principal_axis(pts - self.mean)
        along = (pts - self.mean) @ self.axis
        self.extent = (along.min(), along.max())


def _principal_axis(centered):
    if len(centered) < 3:
        return np.array([1.0, 0.0]), 1.0
    eigvals, eigvecs = np.linalg.eigh(np.cov(centered.T))
    ratio = np.sqrt(eigvals[1] / eigvals[0]) if eigvals[0] > 1e-9 else np.inf
    return eigvecs[:, 1], ratio


def _same_arrow(a, b, ppu):
    gap = np.hypot(*np.maximum(0, np.maximum(a.lo - b.hi, b.lo - a.hi)))
    # A speck joins an arrow only when it touches it: noise farther off would
    # stretch the blob and drag its entry point away.
    if min(len(a.pts), len(b.pts)) < MIN_BLOB_AREA * ppu**2:
        return gap <= SPECK_GAP * ppu
    if gap <= GROUP_GAP * ppu:
        return True
    for shaft, other in ((a, b), (b, a)):
        if shaft.elongation < ELONGATED:
            continue
        offset = other.mean - shaft.mean
        along = offset @ shaft.axis
        across = abs(offset @ np.array([-shaft.axis[1], shaft.axis[0]]))
        beyond = max(shaft.extent[0] - along, along - shaft.extent[1], 0)
        if across <= AXIS_OFFSET * ppu and beyond <= AXIS_GAP * ppu:
            return True
    return False


def _group(pieces, ppu):
    parent = list(range(len(pieces)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i in range(len(pieces)):
        for j in range(i + 1, len(pieces)):
            if root(i) != root(j) and _same_arrow(pieces[i], pieces[j], ppu):
                parent[root(i)] = root(j)
    groups = {}
    for i, piece in enumerate(pieces):
        groups.setdefault(root(i), []).append(piece)
    return list(groups.values())


def _entry_point(pts, foot=None):
    mean = pts.mean(axis=0)
    centered = pts - mean
    axis, elongation = _principal_axis(centered)
    if elongation < ELONGATED:
        return float(mean[0]), float(mean[1])

    along = centered @ axis
    across = np.abs(centered @ np.array([-axis[1], axis[0]]))
    lo, hi = along.min(), along.max()
    end_len = 0.2 * (hi - lo)
    width_lo = across[along <= lo + end_len].mean()
    width_hi = across[along >= hi - end_len].mean()
    if foot is not None:
        lo_is_entry = (foot - mean) @ axis < 0
    else:
        lo_is_entry = width_lo <= width_hi
    # The outermost changed pixel is the rim of the hole; its centre is half a shaft inwards.
    tip = lo + width_lo if lo_is_entry else hi - width_hi
    point = mean + axis * tip
    return float(point[0]), float(point[1])
