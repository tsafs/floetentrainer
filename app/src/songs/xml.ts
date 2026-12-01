// Kleiner XML-Leser für MusicXML: Elemente, Attribute, Text. Ohne DOMParser, damit er auch in den Tests
// (Node) und in jedem Browser gleich arbeitet. Kommentare, Verarbeitungsanweisungen, DOCTYPE und CDATA
// werden verstanden; Namensräume bleiben Teil des Namens. Wirft XmlError bei kaputtem XML.

export interface XmlEl {
  name: string;
  attrs: Record<string, string>;
  children: XmlEl[];
  /** aneinandergehängter Text direkt in diesem Element */
  text: string;
}

export class XmlError extends Error {}

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENT[e] ?? m;
  });
}

/** Liest ein XML-Dokument und gibt das Wurzelelement zurück. */
export function parseXml(src: string): XmlEl {
  const s = src.replace(/^﻿/, "");
  const root: XmlEl = { name: "#doc", attrs: {}, children: [], text: "" };
  const stack: XmlEl[] = [root];
  let i = 0;
  const n = s.length;
  while (i < n) {
    const lt = s.indexOf("<", i);
    const textEnd = lt < 0 ? n : lt;
    if (textEnd > i) stack[stack.length - 1].text += decodeEntities(s.slice(i, textEnd));
    if (lt < 0) break;
    i = lt;
    if (s.startsWith("<!--", i)) {
      const e = s.indexOf("-->", i + 4);
      if (e < 0) throw new XmlError("Kommentar ohne Ende");
      i = e + 3;
    } else if (s.startsWith("<![CDATA[", i)) {
      const e = s.indexOf("]]>", i + 9);
      if (e < 0) throw new XmlError("CDATA ohne Ende");
      stack[stack.length - 1].text += s.slice(i + 9, e);
      i = e + 3;
    } else if (s.startsWith("<?", i)) {
      const e = s.indexOf("?>", i + 2);
      if (e < 0) throw new XmlError("Verarbeitungsanweisung ohne Ende");
      i = e + 2;
    } else if (s.startsWith("<!", i)) {
      // DOCTYPE, gegebenenfalls mit [ … ]
      let depth = 0;
      let j = i + 2;
      for (; j < n; j++) {
        const c = s[j];
        if (c === "[") depth++;
        else if (c === "]") depth--;
        else if (c === ">" && depth <= 0) break;
      }
      i = j + 1;
    } else if (s[i + 1] === "/") {
      const e = s.indexOf(">", i);
      if (e < 0) throw new XmlError("Ende-Tag ohne >");
      const name = s.slice(i + 2, e).trim();
      const top = stack.pop();
      if (!top || top.name !== name || stack.length === 0) throw new XmlError(`Unerwartetes Ende-Tag </${name}>`);
      i = e + 1;
    } else {
      const m = /^<([A-Za-z_][\w.:-]*)/.exec(s.slice(i, i + 200));
      if (!m) throw new XmlError("Ungültiges Tag");
      const el: XmlEl = { name: m[1], attrs: {}, children: [], text: "" };
      let j = i + m[0].length;
      const attrRe = /\s*([A-Za-z_][\w.:-]*)\s*=\s*("([^"]*)"|'([^']*)')|\s*(\/?>)/y;
      for (;;) {
        attrRe.lastIndex = j;
        const a = attrRe.exec(s);
        if (!a) throw new XmlError(`Tag <${el.name}> ist fehlerhaft`);
        j = attrRe.lastIndex;
        if (a[5]) {
          stack[stack.length - 1].children.push(el);
          if (a[5] === ">") stack.push(el);
          break;
        }
        el.attrs[a[1]] = decodeEntities(a[3] ?? a[4] ?? "");
      }
      i = j;
    }
  }
  if (stack.length !== 1) throw new XmlError(`Tag <${stack[stack.length - 1].name}> wird nicht geschlossen`);
  const top = root.children[0];
  if (!top) throw new XmlError("Kein Inhalt");
  return top;
}

/** erstes Kind mit diesem Namen */
export function child(el: XmlEl | undefined, name: string): XmlEl | undefined {
  return el?.children.find((c) => c.name === name);
}
/** alle Kinder mit diesem Namen */
export function kids(el: XmlEl | undefined, name: string): XmlEl[] {
  return el ? el.children.filter((c) => c.name === name) : [];
}
/** Text eines Pfads, z. B. text(note, "pitch", "step") */
export function text(el: XmlEl | undefined, ...path: string[]): string | undefined {
  let cur = el;
  for (const p of path) cur = child(cur, p);
  return cur ? cur.text.trim() : undefined;
}
