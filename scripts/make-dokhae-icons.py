"""독해 앱 아이콘(PNG): 펼친 책 위에 밑줄 세 줄."""
import struct
import zlib
from pathlib import Path

PAPER, INK, DOT = (246, 244, 238), (38, 41, 43), (47, 93, 98)
OUT = Path(__file__).resolve().parent.parent / 'dokhae' / 'public'


def pixel(u, v):
    # 펼친 책 두 쪽
    if 0.2 <= v <= 0.76 and (0.17 <= u <= 0.485 or 0.515 <= u <= 0.83):
        for top in (0.33, 0.44, 0.55):
            if top <= v <= top + 0.028 and (0.23 <= u <= 0.44 or 0.56 <= u <= 0.77):
                return PAPER
        if 0.64 <= v <= 0.668 and 0.56 <= u <= 0.72:
            return PAPER
        return DOT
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
