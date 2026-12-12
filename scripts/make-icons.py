"""앱 아이콘(PNG)을 만든다: 종이색 바탕에 기분 점 하나와 밑줄 하나."""
import struct
import zlib
from pathlib import Path

PAPER, INK, DOT = (247, 243, 234), (46, 42, 36), (207, 114, 87)
OUT = Path(__file__).resolve().parent.parent / 'public'


def pixel(u, v):
    if (u - 0.5) ** 2 + (v - 0.42) ** 2 <= 0.13 ** 2:
        return DOT
    if 0.26 <= u <= 0.74 and 0.66 <= v <= 0.685:
        return INK
    return PAPER


def chunk(kind, data):
    body = kind + data
    return struct.pack('>I', len(data)) + body + struct.pack('>I', zlib.crc32(body))


def png(size, samples=3):
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            total = [0, 0, 0]
            for i in range(samples):
                for j in range(samples):
                    colour = pixel((x + (i + 0.5) / samples) / size, (y + (j + 0.5) / samples) / size)
                    total = [a + b for a, b in zip(total, colour)]
            rows.extend(round(c / samples ** 2) for c in total)
    header = struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header)
            + chunk(b'IDAT', zlib.compress(bytes(rows), 9)) + chunk(b'IEND', b''))


for name, size in [('apple-touch-icon.png', 180), ('icon-192.png', 192), ('icon-512.png', 512)]:
    (OUT / name).write_bytes(png(size))
