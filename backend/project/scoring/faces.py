"""Built-in target faces.

Every World Archery face has the same colour layout measured in ring widths
from the centre: gold (10, 9) out to 2, red (8, 7) to 4, blue (6, 5) to 6,
black (4, 3) to 8 and white (2, 1) to 10. Faces differ only in the real size of
a ring and in which rings are printed, so no reference image is needed: the
scorer finds the coloured zones and scores in ring widths.
"""
from dataclasses import asdict, dataclass

DEFAULT_ARROW_DIAMETER_MM = 5.5

# Outer radius of each colour zone, in ring widths.
GOLD_OUTER = 2
RED_OUTER = 4
BLUE_OUTER = 6


@dataclass(frozen=True)
class Face:
    id: str
    name: str
    ring_width_cm: float
    lowest_ring: int  # 1 for a full 10-ring face, 5 for a 6-ring face
    x_ring: bool = True  # inner 10 (X) is printed

    @property
    def outer_radius(self):
        """Radius of the scoring area, in ring widths."""
        return 11 - self.lowest_ring

    @property
    def diameter_cm(self):
        return round(2 * self.outer_radius * self.ring_width_cm, 1)

    def to_dict(self):
        return {**asdict(self), "outer_radius": self.outer_radius, "diameter_cm": self.diameter_cm}


FACES = {
    f.id: f
    for f in (
        Face("wa_122", "WA 122 cm", 6.1, 1),
        Face("wa_80", "WA 80 cm", 4.0, 1),
        Face("wa_80_6ring", "WA 80 cm 6-ring", 4.0, 5),
        Face("wa_60", "WA 60 cm", 3.0, 1),
        Face("wa_40", "WA 40 cm", 2.0, 1),
    )
}
DEFAULT_FACE = "wa_122"


def get_face(face_id):
    return FACES.get(face_id) or FACES[DEFAULT_FACE]


def score_at(face, x_cm, y_cm, arrow_diameter_mm=DEFAULT_ARROW_DIAMETER_MM):
    """Score of an arrow whose centre is at (x, y) cm from the face centre.

    An arrow that touches a line scores the higher ring, so the distance is
    measured to the edge of the shaft nearest the centre.
    Returns (score, is_x); a miss is 0.
    """
    r = (x_cm**2 + y_cm**2) ** 0.5
    r_edge = max(0.0, r - arrow_diameter_mm / 20) / face.ring_width_cm  # mm radius -> cm -> ring widths
    score = 10 if r_edge <= 1 else 11 - int(-(-r_edge // 1))  # ceil
    if score < face.lowest_ring:
        return 0, False
    return score, face.x_ring and r_edge <= 0.5
