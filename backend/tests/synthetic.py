"""Render camera frames of a target face with arrows, for tests and tuning."""
import cv2
import numpy as np

PPU = 40  # canonical px per ring width
# BGR, centre outwards in pairs of rings: gold, red, blue, black, white
ZONE_COLORS = [(0, 225, 255), (40, 30, 230), (225, 175, 0), (35, 35, 35), (240, 240, 240)]


def render_face(outer_radius=10):
    size = int(2 * (outer_radius + 0.5) * PPU)
    c = size // 2
    img = np.full((size, size, 3), (150, 190, 205), np.uint8)  # straw boss
    for ring in range(outer_radius, 0, -1):
        zone = (ring - 1) // 2
        cv2.circle(img, (c, c), ring * PPU, ZONE_COLORS[zone], -1, cv2.LINE_AA)
        line = (200, 200, 200) if zone == 3 else (25, 25, 25)
        cv2.circle(img, (c, c), ring * PPU, line, 1, cv2.LINE_AA)
    cv2.circle(img, (c, c), PPU // 2, (25, 25, 25), 1, cv2.LINE_AA)
    return img


def face_to_canonical(point, outer_radius=10):
    r = outer_radius + 0.5
    return ((point[0] + r) * PPU, (r - point[1]) * PPU)


class Scene:
    """A fixed camera looking at the face at an angle."""

    def __init__(self, outer_radius=10, frame_size=(1280, 720), seed=0):
        self.outer_radius = outer_radius
        self.w, self.h = frame_size
        self.face = render_face(outer_radius)
        s = self.face.shape[0]
        src = np.float32([[0, 0], [s, 0], [s, s], [0, s]])
        # Camera below and to the left of the target: the face is a trapezoid.
        dst = np.float32([[430, 70], [905, 105], [880, 650], [455, 610]])
        self.H = cv2.getPerspectiveTransform(src, dst)  # canonical -> image
        self.rng = np.random.default_rng(seed)
        noise = self.rng.integers(0, 40, (self.h, self.w, 1), dtype=np.uint8)
        self.background = (np.full((self.h, self.w, 3), (70, 95, 85), np.uint8) + noise).astype(np.uint8)
        self.arrows = []

    def face_to_image(self, point):
        u, v = face_to_canonical(point, self.outer_radius)
        p = cv2.perspectiveTransform(np.float64([[[u, v]]]), self.H)[0, 0]
        return float(p[0]), float(p[1])

    def add_arrow(self, point):
        self.arrows.append(point)

    def frame(self, occluder=False, offset=(0, 0)):
        H = self.H.copy()
        H[0, 2] += offset[0]
        H[1, 2] += offset[1]
        warped = cv2.warpPerspective(self.face, H, (self.w, self.h))
        mask = cv2.warpPerspective(np.full(self.face.shape[:2], 255, np.uint8), H, (self.w, self.h))
        img = self.background.copy()
        img[mask > 0] = warped[mask > 0]
        for point in self.arrows:
            x, y = self.face_to_image(point)
            x, y = x + offset[0], y + offset[1]
            self._draw_arrow(img, x, y)
        if occluder:
            cv2.rectangle(img, (380, 0), (980, 720), (60, 60, 140), -1)
        noisy = img.astype(np.int16) + self.rng.normal(0, 3, img.shape).astype(np.int16)
        img = np.clip(noisy, 0, 255).astype(np.uint8)
        ok, jpeg = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 80])
        return cv2.imdecode(jpeg, cv2.IMREAD_COLOR)

    @staticmethod
    def _draw_arrow(img, x, y, direction=(0.45, 0.9), length=70):
        d = np.array(direction) / np.linalg.norm(direction)
        cv2.circle(img, (int(round(x)), int(round(y))), 2, (15, 15, 15), -1, cv2.LINE_AA)
        steps = 10
        for i in range(steps):
            a = np.array([x, y]) + d * length * i / steps
            b = np.array([x, y]) + d * length * (i + 1) / steps
            thickness = 2 + int(3 * i / steps)
            cv2.line(img, tuple(int(v) for v in a), tuple(int(v) for v in b), (20, 20, 20), thickness, cv2.LINE_AA)
        tail = np.array([x, y]) + d * length
        end = tail + d * 18
        cv2.line(img, tuple(int(v) for v in tail), tuple(int(v) for v in end), (60, 200, 40), 10, cv2.LINE_AA)
