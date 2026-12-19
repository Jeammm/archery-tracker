"""Find a target face in a camera frame, with no reference image.

The gold, red and blue zones are concentric circles on the face. Their images
are ellipses, and two concentric circles are enough to undo the perspective:
the projected centre is the odd eigenvector of C1^-1 C2 (C = the ellipses as
conic matrices) and its polar line is the horizon of the face plane. Mapping
that line to infinity leaves an affine view in which the gold ellipse is turned
back into a circle. The result is a homography from image pixels to face
coordinates in ring widths (x right, y up, origin at the centre).
"""
from dataclasses import dataclass, field

import cv2
import numpy as np

from .faces import BLUE_OUTER, GOLD_OUTER, RED_OUTER

DETECT_MAX_SIDE = 960  # zones are found on a frame no larger than this


@dataclass
class FaceGeometry:
    H: np.ndarray  # image px -> face (ring widths)
    ring_px: float  # pixels per ring width near the centre
    zones: dict = field(default_factory=dict)  # zone name -> cv2 ellipse, image px

    def __post_init__(self):
        self.H_inv = np.linalg.inv(self.H)

    @property
    def center_px(self):
        return tuple(self.to_image([(0.0, 0.0)])[0])

    def to_face(self, points):
        return _apply(self.H, points)

    def to_image(self, points):
        return _apply(self.H_inv, points)

    def distance_to(self, other, probe_radius=GOLD_OUTER):
        """How far apart two locks are, in ring widths, judged on a few face points."""
        probe = [(0, 0), (probe_radius, 0), (0, probe_radius), (-probe_radius, 0), (0, -probe_radius)]
        moved = self.to_face(other.to_image(probe)) - np.asarray(probe, float)
        return float(np.abs(moved).max())

    def camera_foot(self, frame_shape):
        """Where the camera stands over the face plane, in face coordinates (ring widths).

        Plane pose from the homography (Zhang), with a typical phone camera
        assumed: focal length about the image width, principal point centred.
        Arrow shafts stick out of the face towards the shooting line, on the
        camera's side, so in the rectified view each shaft runs away from this
        point and the entry hole is the end nearest to it.
        """
        h, w = frame_shape[:2]
        K = np.array([[w, 0, w / 2], [0, w, h / 2], [0, 0, 1.0]])
        M = np.linalg.solve(K, self.H_inv)
        scale = 2 / (np.linalg.norm(M[:, 0]) + np.linalg.norm(M[:, 1]))
        if M[2, 2] * scale < 0:  # the face must be in front of the camera
            scale = -scale
        r1, r2, t = M[:, 0] * scale, M[:, 1] * scale, M[:, 2] * scale
        R = np.column_stack([r1, r2, np.cross(r1, r2)])
        camera = -R.T @ t
        return float(camera[0]), float(camera[1])

    def summary(self, frame_shape):
        """Ellipses in 0..1 image coordinates, for drawing an overlay in the browser."""
        h, w = frame_shape[:2]
        return {
            name: {"cx": cx / w, "cy": cy / h, "rx": ax / 2 / w, "ry": ay / 2 / h, "angle": ang}
            for name, ((cx, cy), (ax, ay), ang) in self.zones.items()
        }


def _apply(H, points):
    pts = np.asarray(points, dtype=np.float64).reshape(-1, 1, 2)
    return cv2.perspectiveTransform(pts, H).reshape(-1, 2)


# ------------------------------------------------------------------ zone masks

def _zone_masks(hsv):
    gold = cv2.inRange(hsv, (16, 80, 90), (40, 255, 255))
    red = cv2.inRange(hsv, (0, 80, 60), (10, 255, 255)) | cv2.inRange(hsv, (160, 80, 60), (180, 255, 255))
    blue = cv2.inRange(hsv, (85, 70, 40), (130, 255, 255))
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    close = lambda m: cv2.morphologyEx(m, cv2.MORPH_CLOSE, kernel)  # noqa: E731
    # Cumulative masks are filled discs (an arrow shaft only nicks them).
    gold = close(gold)
    gold_red = close(gold | red)
    return gold, gold_red, close(gold_red | blue)


def _outer_contours(mask):
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    return contours


def _ellipse_candidates(mask, min_area):
    """Disc-like blobs of a mask as cv2 ellipses, largest first."""
    found = []
    for contour in _outer_contours(mask):
        if len(contour) < 12:
            continue
        area = cv2.contourArea(contour)
        if area < min_area:
            continue
        ellipse = cv2.fitEllipse(contour)
        (_, _), (ax, ay), _ = ellipse
        if min(ax, ay) <= 0 or min(ax, ay) / max(ax, ay) < 0.25:
            continue
        if area / (np.pi * ax * ay / 4) < 0.8:  # not filled like a disc
            continue
        found.append((area, ellipse))
    found.sort(key=lambda item: -item[0])
    return [ellipse for _, ellipse in found]


def _concentric(inner, outer, ratio):
    """Is `outer` the zone `ratio` times larger than `inner`, around the same centre?"""
    (icx, icy), (iax, iay), _ = inner
    (ocx, ocy), (oax, oay), _ = outer
    inner_r = (iax + iay) / 4
    size = ((oax + oay) / 4) / inner_r
    return abs(size - ratio) < 0.3 * ratio and np.hypot(ocx - icx, ocy - icy) < 0.6 * inner_r


# ------------------------------------------------------------------ conics

def _conic(ellipse):
    (cx, cy), (ax, ay), angle = ellipse
    a, b = ax / 2, ay / 2
    t = np.deg2rad(angle)
    c, s = np.cos(t), np.sin(t)
    G = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]) @ np.array([[1, 0, -cx], [0, 1, -cy], [0, 0, 1]])
    return G.T @ np.diag([1 / a**2, 1 / b**2, -1.0]) @ G


def _transform_conic(C, H):
    H_inv = np.linalg.inv(H)
    return H_inv.T @ C @ H_inv


def _projected_center(C_inner, C_outer):
    values, vectors = np.linalg.eig(np.linalg.solve(C_inner, C_outer))
    if np.abs(values.imag).max() > 1e-6 * np.abs(values).max():
        return None
    values = values.real
    gaps = [min(abs(values[i] - values[j]) for j in range(3) if j != i) for i in range(3)]
    center = vectors[:, int(np.argmax(gaps))].real
    if abs(center[2]) < 1e-12:
        return None
    return center / center[2]


def _circle_from_ellipse(C, radius):
    """Affine map that turns the ellipse C into a circle of `radius` at the origin."""
    Q = C[:2, :2]
    center = np.linalg.solve(Q, -C[:2, 2])
    value = np.append(center, 1) @ C @ np.append(center, 1)
    if value >= 0:
        return None
    L = np.linalg.cholesky(Q / -value)  # (p-c)^T L L^T (p-c) = 1
    A = np.eye(3)
    A[:2, :2] = radius * L.T
    A[:2, 2] = -radius * L.T @ center
    return A


def _upright(H, origin_img):
    """Rotate face coordinates so image 'up' is +y, and flip y to point up."""
    origin, above = _apply(H, [origin_img, (origin_img[0], origin_img[1] - 1.0)])
    dx, dy = above - origin  # still y-down here
    angle = np.arctan2(dx, -dy)  # rotation that sends (dx, dy) to (0, -|d|)
    c, s = np.cos(angle), np.sin(angle)
    R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
    flip = np.diag([1.0, -1.0, 1.0])
    return flip @ R @ H


def _homography(zones):
    """zones: list of (ellipse, radius in ring widths), innermost first."""
    inner, r_inner = zones[0]
    (cx, cy), (ax, ay), _ = inner
    scale = 4 / (ax + ay)  # normalise so the gold radius is about 1
    T = np.array([[scale, 0, -scale * cx], [0, scale, -scale * cy], [0, 0, 1]])
    C_inner = _transform_conic(_conic(inner), T)

    outer, r_outer = zones[-1]
    C_outer = _transform_conic(_conic(outer), T)
    P = np.eye(3)
    if len(zones) > 1:
        center = _projected_center(C_inner, C_outer)
        if center is not None and np.hypot(center[0], center[1]) < 0.6:
            horizon = C_inner @ center
            if abs(horizon[2]) > 1e-9:
                P = np.array([[1, 0, 0], [0, 1, 0], horizon / horizon[2]])
    # Scale from the largest zone: a pixel of edge error matters least there.
    A = _circle_from_ellipse(_transform_conic(C_outer, P), r_outer)
    if A is None:
        return None
    return _upright(A @ P @ T, (cx, cy))


# ------------------------------------------------------------------ edge refinement

REFINE_PPU = 24  # canonical px per ring width while refining
REFINE_RAYS = 90
REFINE_SEARCH = 0.45  # ring widths either side of the expected boundary
REFINE_STEP = 0.12  # colours compared this far either side of a candidate edge
MIN_EDGE = 30  # colour difference (0..255 per channel, Euclidean) that counts as an edge


def _fit_robust(points):
    """Ellipse through edge points, ignoring the worst fifth (arrows, glare)."""
    pts = np.float32(points)
    ellipse = cv2.fitEllipse(pts)
    C = _conic(ellipse)
    homogeneous = np.column_stack([pts, np.ones(len(pts))])
    residual = np.abs(np.einsum("ij,jk,ik->i", homogeneous, C, homogeneous))
    keep = residual <= np.quantile(residual, 0.8)
    return cv2.fitEllipse(pts[keep]) if keep.sum() >= 6 else ellipse


def _refine(frame, H, max_radius):
    """Re-fit the zone boundaries on their colour edges.

    Thresholded masks put a boundary a pixel or so off, differently for each
    colour pair; on the small gold zone that is a few percent of scale. Here
    each boundary (and the black/white one at 8) is found as the strongest
    colour change along rays from the centre, then the same two-circle
    rectification is solved again on those edges.
    """
    boundaries = [r for r in (GOLD_OUTER, RED_OUTER, BLUE_OUTER, 8) if r <= max_radius]
    R = boundaries[-1] + REFINE_SEARCH + REFINE_STEP + 0.2
    size = int(2 * R * REFINE_PPU)
    M = np.array([[REFINE_PPU, 0, R * REFINE_PPU], [0, -REFINE_PPU, R * REFINE_PPU], [0, 0, 1.0]])
    canon = cv2.GaussianBlur(cv2.warpPerspective(frame, M @ H, (size, size)), (3, 3), 0).astype(np.float32)

    angles = np.linspace(0, 2 * np.pi, REFINE_RAYS, endpoint=False)[:, None]
    zones = []
    for boundary in boundaries:
        radii = boundary + np.arange(-REFINE_SEARCH, REFINE_SEARCH + 1e-9, 0.5 / REFINE_PPU)[None, :]

        def sample(r):
            xs = (R + r * np.cos(angles)) * REFINE_PPU
            ys = (R - r * np.sin(angles)) * REFINE_PPU
            return cv2.remap(canon, xs.astype(np.float32), ys.astype(np.float32), cv2.INTER_LINEAR)

        strength = np.linalg.norm(sample(radii + REFINE_STEP) - sample(radii - REFINE_STEP), axis=2)
        best = strength.argmax(axis=1)
        found = strength[np.arange(REFINE_RAYS), best] >= MIN_EDGE
        if found.sum() < REFINE_RAYS // 2:
            continue
        r = radii[0, best[found]]
        a = angles[found, 0]
        points = np.column_stack([(R + r * np.cos(a)) * REFINE_PPU, (R - r * np.sin(a)) * REFINE_PPU])
        zones.append((_fit_robust(points), boundary))
    if len(zones) < 2:
        return H
    H_refined = _homography(zones)
    return H if H_refined is None else H_refined @ M @ H


# ------------------------------------------------------------------ locator

class RingLocator:
    """Face locator that uses the printed colour zones; needs no training.

    max_radius: outermost printed ring, in ring widths (10 for a full face).
    """

    def __init__(self, max_radius=10):
        self.max_radius = max_radius

    def locate(self, frame):
        h, w = frame.shape[:2]
        scale = min(1.0, DETECT_MAX_SIDE / max(h, w))
        small = cv2.resize(frame, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA) if scale < 1 else frame
        hsv = cv2.cvtColor(cv2.GaussianBlur(small, (5, 5), 0), cv2.COLOR_BGR2HSV)
        gold_mask, red_mask, blue_mask = _zone_masks(hsv)
        min_area = 3e-4 * small.shape[0] * small.shape[1]

        best = None
        for gold in _ellipse_candidates(gold_mask, min_area)[:3]:
            zones = [(gold, GOLD_OUTER)]
            for mask, radius in ((red_mask, RED_OUTER), (blue_mask, BLUE_OUTER)):
                match = next(
                    (e for e in _ellipse_candidates(mask, min_area) if _concentric(gold, e, radius / GOLD_OUTER)), None
                )
                if match is not None:
                    zones.append((match, radius))
            if best is None or len(zones) > len(best):
                best = zones
            if len(zones) == 3:
                break
        if best is None:
            return None

        H_small = _homography(best)
        if H_small is None:
            return None
        H_small = _refine(small, H_small, self.max_radius)
        to_small = np.diag([scale, scale, 1.0])
        names = {GOLD_OUTER: "gold", RED_OUTER: "red", BLUE_OUTER: "blue"}
        zones = {
            names[r]: ((cx / scale, cy / scale), (ax / scale, ay / scale), ang)
            for ((cx, cy), (ax, ay), ang), r in best
        }
        (_, _), (ax, ay), _ = best[0][0]
        ring_px = (ax + ay) / 4 / GOLD_OUTER / scale
        return FaceGeometry(H_small @ to_small, ring_px, zones)
