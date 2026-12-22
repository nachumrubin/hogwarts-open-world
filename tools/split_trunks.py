"""Split an untextured GLB of separate trunks into one bark-covered GLB each.

python3 tools/split_trunks.py trunks.glb donor.glb output-folder name

The bark comes from the donor tree. Its trunk is unrolled into a sheet that
tiles both ways, then wrapped around each trunk and its limb. Needs NumPy and
Pillow. Both inputs must be static, uncompressed GLBs with one mesh.
"""
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SIZE = 1024
BAND = (0.13, 0.30)  # Clean part of the donor trunk, as a fraction of its height.


def read(path):
    data = Path(path).read_bytes()
    n = struct.unpack("<I", data[12:16])[0]
    doc, start = json.loads(data[20 : 20 + n]), 28 + n

    def view(i):
        v = doc["bufferViews"][i]
        return start + v.get("byteOffset", 0), v

    def accessor(i):
        a = doc["accessors"][i]
        at, v = view(a["bufferView"])
        width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
        kind = np.dtype({5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]])
        stride = v.get("byteStride", width * kind.itemsize)
        return np.ndarray(
            (a["count"], width), kind, data, at + a.get("byteOffset", 0),
            (stride, kind.itemsize),
        ).copy()

    [mesh] = doc["meshes"]
    [part] = mesh["primitives"]
    at = part["attributes"]
    image = None
    if doc.get("images"):
        material = doc["materials"][part["material"]]["pbrMetallicRoughness"]
        source = doc["textures"][material["baseColorTexture"]["index"]]["source"]
        start_at, v = view(doc["images"][source]["bufferView"])
        image = Image.open(io.BytesIO(data[start_at : start_at + v["byteLength"]]))
    faces = accessor(part["indices"]).reshape(-1, 3).astype(int)
    return (accessor(at["POSITION"]), accessor(at["NORMAL"]),
            accessor(at["TEXCOORD_0"]), faces, image)


def unroll(path):
    """Project the outside of the donor trunk onto an angle by height sheet."""
    p, _, uv, faces, image = read(path)
    y = (p[:, 1] - p[:, 1].min()) / np.ptp(p[:, 1])
    ring = p[(y > BAND[0]) & (y < BAND[1])]
    centre = (ring.min(0) + ring.max(0)) / 2
    x, z = p[:, 0] - centre[0], p[:, 2] - centre[2]
    radius, angle = np.hypot(x, z), np.arctan2(z, x) / (2 * np.pi) + 0.5
    # Extra height is blended over the start, so the sheet repeats vertically.
    lap = SIZE // 5
    rows = SIZE + lap
    depth = np.full((rows, SIZE), -1.0)
    found = np.zeros((rows, SIZE, 2))
    level = (y - BAND[0]) / (BAND[1] - BAND[0]) * rows
    for f in faces:
        v = level[f]
        if v.max() < 0 or v.min() > rows:
            continue
        a = angle[f].copy()
        if np.ptp(a) > 0.5:
            a[a < 0.5] += 1
        a *= SIZE
        det = (v[1] - v[2]) * (a[0] - a[2]) + (a[2] - a[1]) * (v[0] - v[2])
        if abs(det) < 1e-9:
            continue
        r = np.arange(max(0, int(v.min())), min(rows, int(v.max()) + 2))
        c = np.arange(int(a.min()), int(a.max()) + 2)
        if not len(r):
            continue
        R, C = np.meshgrid(r, c, indexing="ij")
        w0 = ((v[1] - v[2]) * (C - a[2]) + (a[2] - a[1]) * (R - v[2])) / det
        w1 = ((v[2] - v[0]) * (C - a[2]) + (a[0] - a[2]) * (R - v[2])) / det
        w = np.stack([w0, w1, 1 - w0 - w1], -1)
        inside = (w > -1e-3).all(-1)
        reach = w @ radius[f]
        C = C % SIZE
        nearer = inside & (reach > depth[R, C])
        depth[R[nearer], C[nearer]] = reach[nearer]
        found[R[nearer], C[nearer]] = (w @ uv[f])[nearer]
    missing = (depth < 0).mean()
    if missing > 0.01:
        raise ValueError(f"Donor trunk has gaps: {missing:.1%}")
    pixels = np.asarray(image.convert("RGB")).astype(float)
    h, w = pixels.shape[:2]
    sheet = pixels[
        np.clip((found[..., 1] * h).astype(int), 0, h - 1),
        np.clip((found[..., 0] * w).astype(int), 0, w - 1),
    ]
    blend = np.linspace(0, 1, lap)[:, None, None]
    out = sheet[:SIZE].copy()
    out[:lap] = sheet[:lap] * blend + sheet[SIZE:] * (1 - blend)
    # Remove broad light and dark patches that would betray the repeat.
    tiled = Image.fromarray(np.tile(out, (3, 3, 1)).clip(0, 255).astype("uint8"))
    broad = np.asarray(tiled.filter(ImageFilter.GaussianBlur(SIZE / 7)))
    broad = broad[SIZE : 2 * SIZE, SIZE : 2 * SIZE].astype(float)
    out *= 0.35 + 0.65 * out.mean((0, 1)) / np.maximum(broad, 1)
    circumference = 2 * np.pi * np.median(radius[(y > BAND[0]) & (y < BAND[1])])
    height = (BAND[1] - BAND[0]) * np.ptp(p[:, 1]) * SIZE / rows
    return out.clip(0, 255), height / circumference


def bumps(sheet):
    """Read the dark cracks as depth and turn them into a normal map."""
    grey = Image.fromarray(np.tile(sheet.mean(-1), (3, 3)).astype("uint8"))
    grey = np.asarray(grey.filter(ImageFilter.GaussianBlur(1.6))).astype(float)
    grey = grey[SIZE : 2 * SIZE, SIZE : 2 * SIZE]
    dx = np.roll(grey, -1, 1) - np.roll(grey, 1, 1)
    dy = np.roll(grey, -1, 0) - np.roll(grey, 1, 0)
    n = np.stack([-dx * 0.045, dy * 0.045, np.ones_like(dx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return (n * 127.5 + 127.5).round()


def components(p, faces):
    _, weld = np.unique(p.round(5), axis=0, return_inverse=True)
    weld = weld.ravel()
    parent = np.arange(weld.max() + 1)

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for a, b, c in weld[faces]:
        parent[root(b)] = root(a)
        parent[root(c)] = root(a)
    owner = np.array([root(i) for i in weld[faces[:, 0]]])
    return [faces[owner == k] for k in np.unique(owner)]


def wrap(corners, axis_point, axis, aspect):
    """Cylindrical coordinates around an axis, continuous within each face."""
    side = np.cross(axis, [0.3, 0.1, 1.0])
    side /= np.linalg.norm(side)
    other = np.cross(axis, side)
    d = corners - axis_point
    along = d @ axis
    a, b = d @ side, d @ other
    u = np.arctan2(b, a) / (2 * np.pi)
    u = np.where((np.ptp(u, axis=1) > 0.5)[:, None] & (u < 0), u + 1, u)
    circumference = 2 * np.pi * np.median(np.hypot(a, b))
    return np.stack([u, along / (circumference * aspect)], -1)


def cover(p, normal, faces, aspect):
    corners = p[faces]
    low, h = corners[..., 1].min(), np.ptp(corners[..., 1])
    level = (corners[..., 1] - low) / h
    ring = corners[(level > 0.25) & (level < 0.45)]
    centre = (ring.min(0) + ring.max(0)) / 2
    radius = np.median(np.hypot(*(ring - centre)[:, [0, 2]].T))
    centre[1] = low
    middle = corners.mean(1)
    out = np.hypot(*(middle - centre)[:, [0, 2]].T)
    uv = wrap(corners, centre, np.array([0.0, 1.0, 0.0]), aspect)
    # The limb is whatever stands clear of the trunk above the root flare.
    limb = (out > radius * 1.55) & ((middle[:, 1] - low) / h > 0.5)
    if limb.sum() > 40:
        points = corners[limb].reshape(-1, 3)
        axis = np.linalg.svd(points - points.mean(0), full_matrices=False)[2][0]
        uv[limb] = wrap(corners[limb], points.mean(0), axis, aspect)
    rows = np.concatenate(
        [corners, normal[faces], uv], -1
    ).reshape(-1, 8).astype("<f4")
    rows, index = np.unique(rows, axis=0, return_inverse=True)
    return rows, index.ravel().astype("<u4")


def jpeg(pixels):
    out = io.BytesIO()
    Image.fromarray(pixels.astype("uint8")).save(out, "JPEG", quality=90)
    return out.getvalue()


def write(path, rows, index, images):
    blobs = [rows[:, :3].tobytes(), rows[:, 3:6].tobytes(), rows[:, 6:].tobytes(),
             index.tobytes(), *images]
    views, body = [], b""
    for blob in blobs:
        views.append({"buffer": 0, "byteOffset": len(body), "byteLength": len(blob)})
        body += blob + b"\0" * (-len(blob) % 4)
    count = len(rows)
    doc = {
        "asset": {"version": "2.0"}, "scene": 0,
        "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}],
        "meshes": [{"primitives": [{
            "attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2},
            "indices": 3, "material": 0}]}],
        "materials": [{
            "doubleSided": True,
            "pbrMetallicRoughness": {"baseColorTexture": {"index": 0},
                                     "metallicFactor": 0, "roughnessFactor": 0.88},
            "normalTexture": {"index": 1}}],
        "samplers": [{"wrapS": 10497, "wrapT": 10497, "magFilter": 9729, "minFilter": 9987}],
        "textures": [{"source": 0, "sampler": 0}, {"source": 1, "sampler": 0}],
        "images": [{"bufferView": 4, "mimeType": "image/jpeg"},
                   {"bufferView": 5, "mimeType": "image/jpeg"}],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": count, "type": "VEC3",
             "min": rows[:, :3].min(0).tolist(), "max": rows[:, :3].max(0).tolist()},
            {"bufferView": 1, "componentType": 5126, "count": count, "type": "VEC3"},
            {"bufferView": 2, "componentType": 5126, "count": count, "type": "VEC2"},
            {"bufferView": 3, "componentType": 5125, "count": len(index), "type": "SCALAR"}],
        "bufferViews": views, "buffers": [{"byteLength": len(body)}],
    }
    head = json.dumps(doc, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    Path(path).write_bytes(
        struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(body))
        + struct.pack("<I4s", len(head), b"JSON") + head
        + struct.pack("<I4s", len(body), b"BIN\0") + body)


def main(trunks, donor, folder, name):
    sheet, aspect = unroll(donor)
    images = [jpeg(sheet), jpeg(bumps(sheet))]
    p, normal, _, faces, _ = read(trunks)
    Path(folder).mkdir(parents=True, exist_ok=True)
    parts = sorted(components(p, faces), key=lambda f: p[f][..., 0].mean())
    for i, part in enumerate(parts, 1):
        rows, index = cover(p, normal, part, aspect)
        write(Path(folder) / f"{name}-{i}.glb", rows, index, images)
        print(f"{name}-{i}", len(index) // 3, "triangles", len(rows), "vertices")


if __name__ == "__main__":
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    main(*sys.argv[1:])
