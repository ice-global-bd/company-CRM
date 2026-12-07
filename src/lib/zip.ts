/**
 * Builds a .zip file in the browser, with no extra package. Files are stored
 * as they are, not compressed again: PDFs and photos are already compressed,
 * so this is fast and the zip is barely bigger.
 */

const table = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(data: Uint8Array) {
  let c = 0xffffffff;
  for (const byte of data) c = (table[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** DOS date and time, as zip files keep them. */
function dosTime(at: Date) {
  return {
    time:
      (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1),
    date:
      ((Math.max(at.getFullYear(), 1980) - 1980) << 9) |
      ((at.getMonth() + 1) << 5) |
      at.getDate(),
  };
}

export interface ZipEntry {
  /** Path inside the zip; "/" makes folders. */
  path: string;
  data: Uint8Array;
}

export function makeZip(entries: ZipEntry[], at = new Date()): Blob {
  const encoder = new TextEncoder();
  const { time, date } = dosTime(at);
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = encoder.encode(entry.path);
    const crc = crc32(entry.data);
    const size = entry.data.length;
    // Bit 11: the name is UTF-8, so Bangla and other scripts survive.
    const fields = (header: DataView, start: number) => {
      header.setUint16(start, 20, true); // version needed
      header.setUint16(start + 2, 0x0800, true); // flags
      header.setUint16(start + 4, 0, true); // stored, not compressed
      header.setUint16(start + 6, time, true);
      header.setUint16(start + 8, date, true);
      header.setUint32(start + 10, crc, true);
      header.setUint32(start + 14, size, true);
      header.setUint32(start + 18, size, true);
      header.setUint16(start + 22, name.length, true);
      header.setUint16(start + 24, 0, true); // extra field length
    };

    const local = new Uint8Array(30 + name.length);
    const l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true);
    fields(l, 4);
    local.set(name, 30);
    parts.push(local, entry.data);

    const record = new Uint8Array(46 + name.length);
    const c = new DataView(record.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true); // made by
    fields(c, 6);
    // comment length, disk, internal and external attributes stay 0
    c.setUint32(42, offset, true);
    record.set(name, 46);
    central.push(record);

    offset += local.length + size;
  }

  const centralSize = central.reduce((n, r) => n + r.length, 0);
  const end = new Uint8Array(22);
  const e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, entries.length, true);
  e.setUint16(10, entries.length, true);
  e.setUint32(12, centralSize, true);
  e.setUint32(16, offset, true);

  return new Blob([...parts, ...central, end] as BlobPart[], {
    type: "application/zip",
  });
}

/** Removes characters that Windows or macOS refuse in file and folder names. */
export const safeName = (text: string) =>
  [...text]
    .map((ch) => (ch < " " || '\\/:*?"<>|'.includes(ch) ? " " : ch))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100) || "file";
