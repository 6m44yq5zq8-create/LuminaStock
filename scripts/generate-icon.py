import math
import os
import struct
import zlib

os.makedirs("build", exist_ok=True)


def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else (hi if v > hi else v)


def smoothstep(e0, e1, x):
    t = clamp((x - e0) / (e1 - e0))
    return t * t * (3.0 - 2.0 * t)


def sdf_rounded_box(px, py, bx, by, r):
    qx = abs(px) - bx + r
    qy = abs(py) - by + r
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r


def sdf_segment(px, py, ax, ay, bx, by):
    pax, pay = px - ax, py - ay
    bax, bay = bx - ax, by - ay
    denom = bax * bax + bay * bay
    h = clamp((pax * bax + pay * bay) / denom) if denom > 1e-9 else 0.0
    return math.hypot(pax - bax * h, pay - bay * h)


def blend(dst, src):
    sa = src[3]
    da = dst[3]
    out_a = sa + da * (1.0 - sa)
    if out_a < 1e-9:
        return (0.0, 0.0, 0.0, 0.0)
    r = (src[0] * sa + dst[0] * da * (1.0 - sa)) / out_a
    g = (src[1] * sa + dst[1] * da * (1.0 - sa)) / out_a
    b = (src[2] * sa + dst[2] * da * (1.0 - sa)) / out_a
    return (r, g, b, out_a)


def render_icon(size):
    pixels = bytearray(size * size * 4)
    aa = 2.0 / size

    # Three clean minimalist architectural bars + subtle upward curve
    bars = [
        # (cx, top_y, bot_y, brightness)
        (-0.38, 0.08, 0.44, 0.48),
        (0.00, -0.14, 0.44, 0.72),
        (0.38, -0.40, 0.44, 0.96),
    ]
    pts = [(-0.48, 0.14), (-0.12, -0.06), (0.14, 0.02), (0.48, -0.38)]

    for y in range(size):
        ny = (y + 0.5) / size * 2.0 - 1.0
        for x in range(size):
            nx = (x + 0.5) / size * 2.0 - 1.0

            # Refined macOS squircle
            d_box = sdf_rounded_box(nx, ny, 0.88, 0.88, 0.36)
            mask = 1.0 - smoothstep(-aa, aa, d_box)
            if mask <= 0.0:
                continue

            # Subtle dark titanium / obsidian slate vertical-diagonal gradient
            t = clamp((ny + 1.0) * 0.5)
            tx = clamp((nx + 1.0) * 0.5)
            r = 0.12 - 0.05 * t - 0.015 * tx
            g = 0.14 - 0.055 * t - 0.01 * tx
            b = 0.18 - 0.065 * t + 0.01 * tx

            # Soft quiet top optical studio reflection (no rainbow blobs)
            top_glow = math.exp(-((nx + 0.15) ** 2 * 1.4 + (ny + 0.85) ** 2 * 2.2)) * 0.14
            r = clamp(r + top_glow * 0.92)
            g = clamp(g + top_glow * 0.96)
            b = clamp(b + top_glow * 1.05)

            col = (r, g, b, mask)

            # Subtle frosted upper lens curvature
            lens_d = sdf_rounded_box(nx, ny + 0.30, 0.78, 0.42, 0.30)
            lens_a = (1.0 - smoothstep(-0.08, 0.16, lens_d)) * 0.09 * clamp(1.0 - (ny + 0.95) * 0.8) * mask
            if lens_a > 0.001:
                col = blend(col, (1.0, 1.0, 1.0, lens_a))

            # Minimalist translucent frosted glass bars
            for cx, top_y, bot_y, bright in bars:
                cy = (top_y + bot_y) * 0.5
                bh = (bot_y - top_y) * 0.5
                db = sdf_rounded_box(nx - cx, ny - cy, 0.115, bh, 0.045)
                ba = (1.0 - smoothstep(-aa, aa, db)) * mask
                if ba > 0.001:
                    grad = clamp(1.0 - (ny - top_y) / max(bot_y - top_y, 0.01) * 0.25)
                    col = blend(col, (0.94 * grad, 0.96 * grad, 1.0 * grad, ba * bright * 0.34))
                    # Crisp hairline outline on each glass bar
                    bar_rim = (1.0 - smoothstep(0.0, 0.025, abs(db + 0.01))) * ba * 0.32
                    if bar_rim > 0.001:
                        col = blend(col, (1.0, 1.0, 1.0, bar_rim))

            # Clean refined trend accent line (calibrated emerald-silver)
            min_seg = 99.0
            for i in range(len(pts) - 1):
                d = sdf_segment(nx, ny, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])
                if d < min_seg:
                    min_seg = d

            # Very soft shadow under line for crisp depth
            line_a = (1.0 - smoothstep(-aa, aa, min_seg - 0.032)) * mask
            if line_a > 0.001:
                col = blend(col, (0.97, 0.98, 1.0, line_a))

            # Subtle emerald tip accent dot
            dot_d = math.hypot(nx - pts[-1][0], ny - pts[-1][1]) - 0.068
            dot_a = (1.0 - smoothstep(-aa, aa, dot_d)) * mask
            if dot_a > 0.001:
                col = blend(col, (0.16, 0.78, 0.52, dot_a))

            # Crisp glass rim highlight (stronger on top edge, quiet on bottom)
            rim = (1.0 - smoothstep(0.0, 0.045, abs(d_box + 0.022))) * mask
            if rim > 0.001:
                rim_light = clamp(0.85 - ny * 0.55 - nx * 0.15, 0.12, 0.95)
                col = blend(col, (1.0, 1.0, 1.0, rim * rim_light * 0.52))

            idx = (y * size + x) * 4
            pixels[idx] = int(clamp(col[0]) * 255 + 0.5)
            pixels[idx + 1] = int(clamp(col[1]) * 255 + 0.5)
            pixels[idx + 2] = int(clamp(col[2]) * 255 + 0.5)
            pixels[idx + 3] = int(clamp(col[3]) * 255 + 0.5)

    return bytes(pixels)


def encode_png(width, height, rgba_bytes):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba_bytes[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), 9)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def write_ico(path, png_entries):
    count = len(png_entries)
    header = struct.pack("<HHH", 0, 1, count)
    offset = 6 + 16 * count
    entries = bytearray()
    payload = bytearray()

    for size, png_data in png_entries:
        w = 0 if size >= 256 else size
        h = 0 if size >= 256 else size
        entries.extend(struct.pack("<BBBBHHII", w, h, 0, 0, 1, 32, len(png_data), offset))
        payload.extend(png_data)
        offset += len(png_data)

    with open(path, "wb") as f:
        f.write(header)
        f.write(entries)
        f.write(payload)


def write_icns(path, icon_blocks):
    payload = bytearray()
    for tag, png_data in icon_blocks:
        payload.extend(tag)
        payload.extend(struct.pack(">I", 8 + len(png_data)))
        payload.extend(png_data)
    total_len = 8 + len(payload)
    with open(path, "wb") as f:
        f.write(b"icns")
        f.write(struct.pack(">I", total_len))
        f.write(payload)


def render_tray_template(size):
    """Monochrome black+alpha template icon for macOS Menu Bar (auto-adapts to Dark/Light)."""
    pixels = bytearray(size * size * 4)
    aa = 2.0 / size
    bars = [
        (-0.48, 0.16, 0.72, 0.65),
        (-0.02, -0.14, 0.72, 0.82),
        (0.44, -0.44, 0.72, 1.0),
    ]
    pts = [(-0.56, -0.02), (-0.16, -0.28), (0.14, -0.16), (0.56, -0.62)]

    for y in range(size):
        ny = (y + 0.5) / size * 2.0 - 1.0
        for x in range(size):
            nx = (x + 0.5) / size * 2.0 - 1.0
            alpha = 0.0

            for cx, top_y, bot_y, opacity in bars:
                cy = (top_y + bot_y) * 0.5
                bh = (bot_y - top_y) * 0.5
                db = sdf_rounded_box(nx - cx, ny - cy, 0.14, bh, 0.05)
                ba = (1.0 - smoothstep(-aa, aa, db)) * opacity
                alpha = max(alpha, ba)

            min_seg = 99.0
            for i in range(len(pts) - 1):
                d = sdf_segment(nx, ny, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])
                if d < min_seg:
                    min_seg = d
            line_a = 1.0 - smoothstep(-aa, aa, min_seg - 0.055)
            alpha = max(alpha, line_a)

            dot_d = math.hypot(nx - pts[-1][0], ny - pts[-1][1]) - 0.095
            dot_a = 1.0 - smoothstep(-aa, aa, dot_d)
            alpha = max(alpha, dot_a)

            idx = (y * size + x) * 4
            pixels[idx] = 0
            pixels[idx + 1] = 0
            pixels[idx + 2] = 0
            pixels[idx + 3] = int(clamp(alpha) * 255 + 0.5)

    return bytes(pixels)


sizes = [512, 256, 128, 64, 48, 32, 16]
ico_entries = []
png_by_size = {}

for s in sizes:
    rgba = render_icon(s)
    png_data = encode_png(s, s, rgba)
    png_by_size[s] = png_data
    if s <= 256:
        ico_entries.append((s, png_data))

with open("build/icon.png", "wb") as f:
    f.write(png_by_size[512])

write_ico("build/icon.ico", ico_entries)
write_icns(
    "build/icon.icns",
    [
        (b"ic07", png_by_size[128]),
        (b"ic08", png_by_size[256]),
        (b"ic09", png_by_size[512]),
    ],
)

with open("build/trayTemplate.png", "wb") as f:
    f.write(encode_png(16, 16, render_tray_template(16)))
with open("build/trayTemplate@2x.png", "wb") as f:
    f.write(encode_png(32, 32, render_tray_template(32)))

print("Generated 512x512 icon.png, icon.icns, icon.ico, trayTemplate.png, trayTemplate@2x.png successfully.")
