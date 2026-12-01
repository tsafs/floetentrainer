// Entpacken komprimierter MusicXML-Dateien (.mxl sind ZIP-Archive). Liest das Inhaltsverzeichnis am
// Dateiende und entpackt mit DecompressionStream („deflate-raw“), das Chrome und Node von Haus aus können.

export class ZipError extends Error {}

export interface ZipEntry {
  name: string;
  method: number;
  /** Beginn der Daten im Archiv */
  offset: number;
  size: number;
  usize: number;
}

/** Ist das ein ZIP-Archiv (beginnt mit „PK\x03\x04“)? */
export function isZip(b: Uint8Array): boolean {
  return b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4;
}

export function zipEntries(b: Uint8Array): ZipEntry[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ZipError("Das Archiv ist beschädigt (kein Inhaltsverzeichnis).");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const out: ZipEntry[] = [];
  const dec = new TextDecoder();
  for (let k = 0; k < count; k++) {
    if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) throw new ZipError("Das Archiv ist beschädigt.");
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const usize = v.getUint32(p + 24, true);
    const nlen = v.getUint16(p + 28, true);
    const xlen = v.getUint16(p + 30, true);
    const clen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nlen));
    if (local + 30 > b.length || v.getUint32(local, true) !== 0x04034b50) throw new ZipError("Das Archiv ist beschädigt.");
    const offset = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    out.push({ name, method, offset, size, usize });
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

export async function readEntry(b: Uint8Array, e: ZipEntry): Promise<Uint8Array> {
  const data = b.subarray(e.offset, e.offset + e.size);
  if (e.method === 0) return data;
  if (e.method !== 8) throw new ZipError("Das Archiv ist auf eine unbekannte Art gepackt.");
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Text der Hauptdatei eines .mxl-Archivs (laut META-INF/container.xml, sonst die erste .xml-Datei). */
export async function mxlText(b: Uint8Array): Promise<string> {
  const entries = zipEntries(b);
  const dec = new TextDecoder();
  let target: ZipEntry | undefined;
  const container = entries.find((e) => e.name === "META-INF/container.xml");
  if (container) {
    const m = /full-path\s*=\s*"([^"]+)"/.exec(dec.decode(await readEntry(b, container)));
    if (m) target = entries.find((e) => e.name === m[1]);
  }
  target ??= entries.find((e) => !e.name.startsWith("META-INF/") && /\.(xml|musicxml)$/i.test(e.name));
  if (!target) throw new ZipError("Im Archiv steckt keine MusicXML-Datei.");
  return dec.decode(await readEntry(b, target));
}
