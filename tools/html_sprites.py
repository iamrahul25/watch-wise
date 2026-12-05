"""Digits a prototype draws as artwork: one picture (or short loop) per value of each digit."""

import numpy as np
from PIL import Image

from gen_html_faces import K, SIZE
from html_auto import changed
from html_vector import Vec, split_common, vec

# digit -> (values it can show, NOW overrides that put value v there)
CLOCK = {
    "h1": (range(3), lambda v: {"hours": f"{v}0"}),
    "h2": (range(10), lambda v: {"hours": f"1{v}"}),
    "m1": (range(6), lambda v: {"minutes": f"{v}0"}),
    "m2": (range(10), lambda v: {"minutes": f"0{v}"}),
    "s1": (range(6), lambda v: {"seconds": f"{v}0"}),
    "s2": (range(10), lambda v: {"seconds": f"0{v}"}),
}


def digits(face, layout, shots, fields, base, times=(0,), step=100, prefix="d"):
    """shots(list of NOW overrides) -> images. Each digit in `fields` (names from CLOCK) gets
    the part of the face that changes with it; with several `times`, as a loop."""
    jobs, spans = [], []
    for field in fields:
        values, override = CLOCK[field]
        start = len(jobs)
        jobs += [{**base, **override(v), "time": base.get("time", 0) + t} for v in values for t in times]
        spans.append((field, list(values), start))
    images = shots(jobs)
    boxes = []
    for field, values, start in spans:
        mask = np.zeros((SIZE, SIZE), bool)
        first = images[start]
        for n in range(1, len(values)):
            mask |= changed(first, images[start + n * len(times)])
        ys, xs = np.nonzero(mask)
        boxes.append([int(xs.min()) // 5 * 5, int(ys.min()) // 5 * 5,
                      min(SIZE, int(xs.max()) // 5 * 5 + 5), min(SIZE, int(ys.max()) // 5 * 5 + 5)])
    # Neighbouring digits must not paint over each other: split any overlap down the middle.
    order = sorted(range(len(boxes)), key=lambda i: boxes[i][0])
    for a, b in zip(order, order[1:]):
        one, two = boxes[a], boxes[b]
        if one[2] > two[0] and one[1] < two[3] and two[1] < one[3]:
            one[2] = two[0] = (one[2] + two[0]) // 10 * 5
    for (field, values, start), box in zip(spans, boxes):
        x0, y0, x1, y1 = box
        cuts = {value: [images[start + n * len(times) + k].crop(box) for k in range(len(times))]
                for n, value in enumerate(values)}
        # What every value draws alike (the tube, the glass) is drawn once, under and over them.
        over = None
        flat = [img for frames in cuts.values() for img in frames]
        if all(vec(img) is not None for img in flat):
            under_shapes, middles, over_shapes = split_common([vec(img) for img in flat])
            for img, middle in zip(flat, middles):
                img.info = dict(img.info)
                img.info["vec"] = Vec(middle, x1 - x0, y1 - y0)
            if under_shapes:
                shared(face, layout, f"{prefix}_{field}_under", under_shapes, box)
            over = over_shapes
        for n, value in enumerate(values):
            frames = cuts[value]
            name = f"{prefix}_{field}_{value}"

            def add():
                if len(times) == 1:
                    face.picture(name, frames[0])
                    layout.image(name, x0 / K, y0 / K, (x1 - x0) / K, (y1 - y0) / K)
                else:
                    full = []
                    for frame in frames:
                        img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
                        img.paste(frame, (x0, y0))
                        full.append(img)
                    face.animation(layout, name, full, step)

            layout.between(field, value, value, add)
        if over:
            shared(face, layout, f"{prefix}_{field}_over", over, box)


def shared(face, layout, name, shapes, box):
    """Shapes every value of a digit draws, as one picture that always shows."""
    x0, y0, x1, y1 = box
    img = Image.new("RGBA", (x1 - x0, y1 - y0), (0, 0, 0, 0))
    img.info["vec"] = Vec(shapes, x1 - x0, y1 - y0)
    face.picture(name, img)
    layout.image(name, x0 / K, y0 / K, (x1 - x0) / K, (y1 - y0) / K)
