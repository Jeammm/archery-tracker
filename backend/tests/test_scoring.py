import math

import cv2

import numpy as np
import pytest

from project.scoring.engine import SessionScorer
from project.scoring.faces import FACES, get_face, score_at
from project.scoring.geometry import RingLocator
from tests.synthetic import Scene

WA122 = FACES["wa_122"]


# ---------------------------------------------------------------- scoring rules

@pytest.mark.parametrize(
    "r_rings, expected",
    [(0.0, (10, True)), (0.4, (10, True)), (0.9, (10, False)), (1.5, (9, False)), (4.2, (6, False)), (9.9, (1, False))],
)
def test_score_by_ring(r_rings, expected):
    assert score_at(WA122, r_rings * WA122.ring_width_cm, 0, arrow_diameter_mm=0) == expected


def test_line_cutter_scores_higher_ring():
    # Centre 1 mm outside the 10 line, but a 5.5 mm shaft touches it.
    x = WA122.ring_width_cm + 0.1
    assert score_at(WA122, x, 0, arrow_diameter_mm=5.5)[0] == 10
    assert score_at(WA122, x, 0, arrow_diameter_mm=0)[0] == 9


def test_miss_and_six_ring_face():
    assert score_at(WA122, 0, -11 * WA122.ring_width_cm) == (0, False)
    six = FACES["wa_80_6ring"]
    assert score_at(six, 5.5 * six.ring_width_cm, 0, arrow_diameter_mm=0) == (5, False)
    assert score_at(six, 6.5 * six.ring_width_cm, 0, arrow_diameter_mm=0) == (0, False)


def test_unknown_face_falls_back_to_default():
    assert get_face("nope").id == "wa_122"


# ---------------------------------------------------------------- face locator

def test_locator_recovers_face_plane_under_perspective():
    scene = Scene()
    geometry = RingLocator().locate(scene.frame())
    assert geometry is not None
    assert set(geometry.zones) == {"gold", "red", "blue"}
    points = [(3, 0), (0, -5), (-7, 4), (6, 6), (9, -3)]
    found = geometry.to_face([scene.face_to_image(p) for p in points])
    # Rings carry no orientation, so the face is recovered up to a rotation about
    # its centre: compare distances from the centre and between points.
    assert math.hypot(*geometry.to_face([scene.face_to_image((0, 0))])[0]) < 0.05
    for (px, py), (fx, fy) in zip(points, found):
        assert abs(math.hypot(fx, fy) - math.hypot(px, py)) < 0.05
    for i in range(len(points)):
        for j in range(i):
            true = math.dist(points[i], points[j])
            assert abs(math.dist(found[i], found[j]) - true) < 0.08


def test_locator_finds_nothing_without_a_face():
    scene = Scene()
    assert RingLocator().locate(scene.background) is None


# ---------------------------------------------------------------- realtime engine

def run(scorer, frames):
    results = [scorer.process(f) for f in frames]
    return results, [s for r in results for s in r.shots]


def test_scores_new_arrows_once_each():
    scene = Scene()
    scorer = SessionScorer(WA122)
    assert scorer.process(scene.frame()).state == "ready"

    scorer.start_end()
    run(scorer, [scene.frame() for _ in range(2)])

    scene.add_arrow((1.4, -0.6))  # 9
    _, shots = run(scorer, [scene.frame() for _ in range(5)])
    assert len(shots) == 1
    assert shots[0].score == 9

    scene.add_arrow((-3.6, 2.1))  # r = 4.17 -> 6
    _, shots = run(scorer, [scene.frame() for _ in range(5)])
    assert len(shots) == 1
    shot = shots[0]
    assert shot.score == 6
    rw = WA122.ring_width_cm
    expected = scorer.geometry.to_face([scene.face_to_image((-3.6, 2.1))])[0]
    assert math.hypot(shot.x / rw - expected[0], shot.y / rw - expected[1]) < 0.15

    _, shots = run(scorer, [scene.frame() for _ in range(5)])
    assert shots == []


def test_arrows_in_target_before_the_end_are_ignored():
    scene = Scene()
    scene.add_arrow((2.5, 2.5))
    scorer = SessionScorer(WA122)
    scorer.process(scene.frame())
    scorer.start_end()
    _, shots = run(scorer, [scene.frame() for _ in range(6)])
    assert shots == []


def test_target_sway_is_not_an_arrow():
    scene = Scene()
    scorer = SessionScorer(WA122)
    scorer.start_end()
    frames = [scene.frame()] + [scene.frame(offset=(dx, dy)) for dx, dy in [(6, 3), (6, 3), (6, 3), (-4, 2), (0, 0)]]
    _, shots = run(scorer, frames)
    assert shots == []


def test_someone_in_front_of_the_target_suggests_ending():
    scene = Scene()
    scorer = SessionScorer(WA122)
    scorer.start_end()
    scorer.process(scene.frame())
    results, shots = run(scorer, [scene.frame(occluder=True) for _ in range(8)])
    assert shots == []
    assert {r.state for r in results} == {"occluded"}
    assert sum(r.end_suggested for r in results) == 1


def test_accuracy_across_the_face():
    """One arrow at a time anywhere on the face, including black shafts over the black zone."""
    rng = np.random.default_rng(7)
    rw = WA122.ring_width_cm
    errors, wrong = [], 0
    for _ in range(20):
        r, a = rng.uniform(0, 9.5), rng.uniform(0, 2 * math.pi)
        point = (r * math.cos(a), r * math.sin(a))
        scene = Scene(seed=int(rng.integers(1000)))
        scorer = SessionScorer(WA122)
        scorer.start_end()
        run(scorer, [scene.frame() for _ in range(2)])
        scene.add_arrow(point)
        _, shots = run(scorer, [scene.frame() for _ in range(5)])
        assert len(shots) == 1, point
        expected = scorer.geometry.to_face([scene.face_to_image(point)])[0]
        errors.append(math.hypot(shots[0].x / rw - expected[0], shots[0].y / rw - expected[1]))
        edge = math.hypot(*expected) - 5.5 / 20 / rw  # nearest edge of the shaft, ring widths
        on_a_line = abs(edge - round(edge)) < 0.1
        wrong += not on_a_line and shots[0].score != score_at(WA122, expected[0] * rw, expected[1] * rw)[0]
    errors.sort()
    assert errors[len(errors) // 2] < 0.1
    assert errors[-1] < 0.35
    assert wrong == 0  # arrows touching a line may go either way, all others must be right


def _phone_jpeg(frame, quality=70):
    """The phone sends JPEG on top of the synthetic frame's own compression."""
    ok, data = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, quality])
    return cv2.imdecode(data, cv2.IMREAD_COLOR)


@pytest.mark.parametrize("seed", [2, 6, 8])
def test_compressed_stream_tight_group(seed):
    """Recompressed frames and arrows landing beside each other: every arrow is
    scored once, at its own place, and compression noise never becomes a shot."""
    rng = np.random.default_rng(seed)
    scene = Scene(seed=seed)
    scorer = SessionScorer(WA122)
    run(scorer, [_phone_jpeg(scene.frame()) for _ in range(3)])
    scorer.start_end()
    run(scorer, [_phone_jpeg(scene.frame()) for _ in range(3)])
    center = rng.uniform(-3, 3, size=2)
    landed = []
    while len(landed) < 6:
        point = tuple(center + rng.normal(0, 0.6, size=2))
        # An arrow touching another (a few mm apart) hides behind it: added by hand.
        if any(math.dist(point, p) < 0.35 for p in landed):
            continue
        landed.append(point)
        scene.add_arrow(point)
        _, shots = run(scorer, [_phone_jpeg(scene.frame()) for _ in range(6)])
        assert len(shots) == 1, point
        expected = scorer.geometry.to_face([scene.face_to_image(point)])[0]
        found = (shots[0].x / WA122.ring_width_cm, shots[0].y / WA122.ring_width_cm)
        assert math.dist(found, expected) < 0.35, point


def test_phone_bumped_mid_end():
    """The face moves in the picture during an end: arrows already scored stay
    scored, and the next arrow is still found once."""
    scene = Scene()
    scorer = SessionScorer(WA122)
    scorer.process(scene.frame())
    scorer.start_end()
    run(scorer, [scene.frame() for _ in range(2)])
    scene.add_arrow((1.0, 2.0))
    _, first = run(scorer, [scene.frame() for _ in range(5)])
    bumped = (40, 25)
    results, during = run(scorer, [scene.frame(offset=bumped) for _ in range(5)])
    scene.add_arrow((-3.0, -1.5))
    _, second = run(scorer, [scene.frame(offset=bumped) for _ in range(5)])
    assert len(first) == 1 and during == [] and len(second) == 1
    assert results[-1].state == "scoring"
    assert abs(math.hypot(second[0].x, second[0].y) / WA122.ring_width_cm - math.hypot(-3.0, -1.5)) < 0.3
