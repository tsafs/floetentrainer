// MusicXML einlesen: Übersetzung nach ABC, gepackte .mxl-Dateien, Fehlermeldungen, Speichern als eigenes Lied.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { musicXmlToAbc, MusicXmlError } from "../../src/songs/musicxml";
import { addOwnSongs, looksLikeXml, ownEntryById, ownVoiceSongs, readFileImport, readOwn, readTextImport, readXmlImport, withIdBase } from "../../src/songs/own";
import { layoutVoices, sameBars } from "../../src/songs/layout";
import { engraveVoices } from "../../src/songs/engrave";
import { parseXml, XmlError } from "../../src/songs/xml";
import { buildTimeline, playOrder, withVoices } from "../../src/songs/timeline";
import { defaultData, normalizeData } from "../../src/store/data";
import { backupJson, parseBackup } from "../../src/store/storage";

const file = (name: string) => readFileSync(`${__dirname}/xml/${name}`);
const LIED = file("test-lied.musicxml").toString("utf8");

/** kleines Gerüst: Takte (Inhalt von <measure>) zu einer Datei */
function score(measures: string[], attrs = "<divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time>", head = ""): string {
  return (
    `<?xml version="1.0"?><score-partwise version="4.0">${head}<part-list><score-part id="P1"><part-name>x</part-name></score-part></part-list><part id="P1">` +
    measures.map((m, i) => `<measure number="${i + 1}">${i === 0 ? `<attributes>${attrs}</attributes>` : ""}${m}</measure>`).join("") +
    `</part></score-partwise>`
  );
}
const n = (step: string, oct: number, dur: number, extra = "") => `<note><pitch><step>${step}</step>${extra}<octave>${oct}</octave></pitch><duration>${dur}</duration><voice>1</voice></note>`;

describe("XML-Leser", () => {
  it("liest Elemente, Attribute, Text, Entitäten, CDATA; überspringt Kommentare und DOCTYPE", () => {
    const x = parseXml(`<?xml version="1.0"?><!DOCTYPE a [<!ENTITY x "y">]><!-- k --><a b='1' c="&amp;&#65;"><d>Text &lt;1&gt;</d><e/><![CDATA[<roh>]]></a>`);
    expect(x.name).toBe("a");
    expect(x.attrs).toEqual({ b: "1", c: "&A" });
    expect(x.children.map((c) => c.name)).toEqual(["d", "e"]);
    expect(x.children[0].text).toBe("Text <1>");
    expect(x.text).toBe("<roh>");
  });
  it("meldet kaputtes XML", () => {
    expect(() => parseXml("<a><b></a>")).toThrow(XmlError);
    expect(() => parseXml("<a>")).toThrow(XmlError);
    expect(() => parseXml("")).toThrow(XmlError);
  });
});

describe("MusicXML → Lied", () => {
  it("Testlied: Titel, Komponist, Tonart, Takt, Tempo und Kopffelder", () => {
    const c = musicXmlToAbc(LIED);
    expect(c.title).toBe("Test & Lied");
    expect(c.composer).toBe("Johann Muster");
    expect(c.abc).toMatch(/^X:1\nT:Test & Lied\nC:Johann Muster\nM:3\/4\nL:1\/4\nQ:1\/4=96\nK:G\n/);
    expect(c.omitted).toEqual(["Akkordtöne", "Vorschläge"]);
    expect(c.voices).toEqual(["1. Stimme", "2. Stimme"]);
  });

  it("Testlied: Noten, Vorzeichen, Bögen, Triole, Atemzeichen, Wiederholung mit Klammern, Liedtext", () => {
    const r = readXmlImport(LIED);
    expect(r.errors).toEqual([]);
    const t = r.tunes[0];
    expect(t.format).toBe("musicxml");
    expect(t.source).toBe(LIED);
    const s = t.tune.song;
    expect(t.tune.hints).toEqual([]);
    // Töne in Lesereihenfolge: Auftakt d², dann g¹. fis¹ f¹(♮) e¹ b¹~b¹ Triole a¹ h¹(♮) c², Pause, d² | g¹
    expect(s.notes.map((x) => x.pitch.id)).toEqual(["d2", "g1", "fis1", "f1", "e1", "b1", "b1", "a1", "h1", "c2", "d2", "g1"]);
    expect(s.notes.map((x) => x.q)).toEqual([1, 1.5, 0.5, 1, 1, 2, 1, 1 / 3, 1 / 3, 1 / 3, 0.5, 2]);
    expect(s.notes[3].accidental).toBe("natural");
    expect(s.notes[5].tie).toBe(true);
    expect(s.notes[6].tiedFromPrev).toBe(true);
    expect(s.notes[3].slurStart).toBe(true);
    expect(s.notes[4].slurEnd).toBe(true);
    expect(s.notes[7].tuplet).toMatchObject({ p: 3, q: 2, start: true });
    expect(s.notes[9].tuplet).toMatchObject({ end: true });
    expect(s.notes[10].breath).toBe(true);
    expect(s.bars.map((b) => [b.pickup, b.repeatStart, b.barline, b.voltaNumbers ?? null])).toEqual([
      [true, false, "single", null],
      [false, true, "single", null],
      [false, false, "single", null],
      [false, false, "repeatEnd", [1]],
      [false, false, "final", [2]],
    ]);
    expect(s.notes.map((x) => x.syllable?.text ?? null).slice(0, 6)).toEqual(["Ein", "Lie", "der", "klingt", null, "schön"]);
    expect(s.notes[1].syllable?.hyphen).toBe(true);
    expect(s.composer).toBe("Johann Muster");
    expect(s.tempo).toEqual({ beat: 1, bpm: 96 });
    expect(s.time).toEqual({ num: 3, den: 4 });
    expect(s.key.fifths).toBe(1);
  });

  it(".mxl (ZIP) wird entpackt und ergibt dasselbe Lied", async () => {
    const r = await readFileImport(new Uint8Array(file("test-lied.mxl")));
    expect(r.errors).toEqual([]);
    expect(r.tunes[0].tune.song.notes.length).toBe(12);
    expect(r.tunes[0].source).toBe(LIED);
  });

  it("Datei- und Text-Eingabe erkennen MusicXML und ABC selbst", async () => {
    expect(looksLikeXml(LIED)).toBe(true);
    expect(looksLikeXml("X:1\nT:x\nK:C\nC|")).toBe(false);
    expect(readTextImport(LIED).tunes[0].format).toBe("musicxml");
    expect(readTextImport("X:1\nT:x\nK:C\nC D E F|]\n").tunes[0].format).toBe("abc");
    const r = await readFileImport(new TextEncoder().encode(LIED));
    expect(r.tunes[0].format).toBe("musicxml");
  });

  it("Tonarten: Moll, Kirchentonart, Be-Tonart, Tonartwechsel", () => {
    const k = (fifths: number, mode: string) => musicXmlToAbc(score([n("C", 5, 4)], `<divisions>1</divisions><key><fifths>${fifths}</fifths><mode>${mode}</mode></key><time><beats>4</beats><beat-type>4</beat-type></time>`)).abc;
    expect(k(0, "minor")).toContain("K:Am");
    expect(k(-1, "major")).toContain("K:F");
    expect(k(-3, "minor")).toContain("K:Cm");
    expect(k(0, "dorian")).toContain("K:Ddor");
    expect(k(1, "mixolydian")).toContain("K:Dmix");
    const change = musicXmlToAbc(score([n("F", 5, 4), `<attributes><key><fifths>2</fifths></key></attributes>${n("F", 5, 2, "<alter>1</alter>")}${n("C", 5, 2, "<alter>1</alter>")}`]));
    expect(change.abc).toContain("[K:D]");
    // nach dem Wechsel stehen fis und cis in der Tonart: keine Vorzeichen nötig
    const s = readXmlImport(score([n("F", 5, 4), `<attributes><key><fifths>2</fifths></key></attributes>${n("F", 5, 2, "<alter>1</alter>")}${n("C", 5, 2, "<alter>1</alter>")}`])).tunes[0].tune.song;
    expect(s.notes.map((x) => x.pitch.id)).toEqual(["f2", "fis2", "cis2"]);
  });

  it("Vorzeichen gelten bis zum Taktende, je Oktave; danach wieder die Tonart", () => {
    const s = readXmlImport(
      score([n("F", 4, 1, "<alter>1</alter>") + n("F", 4, 1, "<alter>1</alter>") + n("F", 5, 1) + n("F", 4, 1), n("F", 4, 4)]),
    ).tunes[0].tune.song;
    expect(s.notes.map((x) => x.pitch.id)).toEqual(["fis1", "fis1", "f2", "f1", "f1"]);
  });

  it("Pausen, ganze Taktpausen und Taktwechsel", () => {
    const s = readXmlImport(
      score([`<note><rest measure="yes"/><duration>4</duration><voice>1</voice></note>`, `<attributes><time><beats>3</beats><beat-type>4</beat-type></time></attributes>${n("G", 4, 3)}`]),
    ).tunes[0].tune.song;
    expect(s.bars.map((b) => b.time.num)).toEqual([4, 3]);
    expect(s.bars[0].events[0].kind).toBe("rest");
    expect(s.notes.length).toBe(1);
  });

  it("Akkorde: der oberste Ton bleibt; die zweite Notenzeile wird eine eigene Stimme", () => {
    const c = musicXmlToAbc(
      score(
        [`${n("C", 5, 4)}<note><chord/><pitch><step>E</step><octave>5</octave></pitch><duration>4</duration><voice>1</voice></note><backup><duration>4</duration></backup><note><pitch><step>C</step><octave>3</octave></pitch><duration>4</duration><voice>5</voice><staff>2</staff></note>`],
        "<divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves>",
      ),
    );
    expect(c.abc).toContain("e4");
    expect(c.omitted).toContain("Akkordtöne");
    expect(c.voices).toEqual(["1. Stimme", "2. Stimme"]);
    expect(c.abc).toContain('V:2 name="2. Stimme"\nC,4');
  });

  it("verständliche Fehler: kein XML, keine MusicXML, timewise, ohne Noten", () => {
    expect(() => musicXmlToAbc("<a>")).toThrow(MusicXmlError);
    expect(() => musicXmlToAbc("<html><body/></html>")).toThrow(/keine MusicXML/);
    expect(() => musicXmlToAbc("<score-timewise/>")).toThrow(/timewise/);
    expect(() => musicXmlToAbc(score([`<note><rest/><duration>4</duration><voice>1</voice></note>`]))).toThrow(/keine Noten/);
    const r = readXmlImport("<?xml version='1.0'?><score-partwise><part-list/></score-partwise>");
    expect(r.tunes).toEqual([]);
    expect(r.errors[0].message).toMatch(/keine Noten/);
  });

  it("kaputtes ZIP gibt eine Meldung statt eines Absturzes", async () => {
    const bytes = new Uint8Array(file("test-lied.mxl"));
    const r = await readFileImport(bytes.slice(0, 200));
    expect(r.tunes).toEqual([]);
    expect(r.errors[0].message).toMatch(/Archiv|entpacken/);
  });
});

describe("MusicXML als eigenes Lied", () => {
  it("wird mit Format, Quelltext und Merkmalen gespeichert und beim Start neu gelesen", () => {
    const d = defaultData();
    const item = readXmlImport(LIED).tunes[0];
    const [o] = addOwnSongs(d, [{ item, shift: 0, meta: { composer: "", genres: ["kinder"], moods: ["froehlich"] } }], 42);
    expect(o).toMatchObject({ id: "xml-test-lied", format: "musicxml", source: LIED, composer: "", genres: ["kinder"], moods: ["froehlich"], added: 42 });
    const e = ownEntryById(d, "xml-test-lied")!;
    expect(e.song!.title).toBe("Test & Lied");
    expect(e.song!.composer).toBe("Johann Muster"); // aus der Datei, weil keiner gewählt wurde
    expect(e.tune!.omitted).toContain("Vorschläge");
  });

  it("geänderter Titel und Komponist gelten für das gelesene Lied", () => {
    const d = defaultData();
    const [o] = addOwnSongs(d, [{ item: readXmlImport(LIED).tunes[0], shift: 0 }]);
    o.title = "Mein Lied";
    o.composer = "Unbekannt";
    const e = readOwn(o);
    expect(e.song!.title).toBe("Mein Lied");
    expect(e.song!.composer).toBe("Unbekannt");
  });

  it("kommt in die Sicherung und wieder heraus", () => {
    const d = defaultData();
    addOwnSongs(d, [{ item: readXmlImport(LIED).tunes[0], shift: 0, meta: { genres: ["klassik"] } }]);
    const back = parseBackup(backupJson(d));
    expect(back.ownSongs[0]).toEqual(d.ownSongs[0]);
    expect(readOwn(back.ownSongs[0]).song!.notes.length).toBe(12);
  });

  it("ein nicht mehr lesbares MusicXML-Lied bleibt erhalten und nennt den Grund", () => {
    const d = normalizeData({ version: 3, ownSongs: [{ id: "xml-kaputt", title: "Kaputt", format: "musicxml", source: "<score-partwise><kaputt>" }] });
    const e = readOwn(d.ownSongs[0]);
    expect(e.song).toBeNull();
    expect(e.error).toMatch(/kein lesbares XML/);
  });
});

describe("MusicXML: Stimmen und Sprungzeichen", () => {
  const BOURLESQUE = file("bourlesque-andromr.musicxml").toString("utf8");

  it("Duett aus Andromr: beide Notenzeilen werden Stimmen, die zweite ist wählbar", () => {
    const r = readXmlImport(BOURLESQUE);
    expect(r.errors).toEqual([]);
    const t = r.tunes[0].tune;
    expect(t.voices.map((v) => v.name)).toEqual(["1. Stimme", "2. Stimme"]);
    expect(t.omitted).toEqual([]);
    const ids = (s: { notes: { pitch: { id: string } }[] }) => s.notes.map((x) => x.pitch.id);
    expect(ids(t.song).slice(0, 6)).toEqual(["g1", "a1", "h1", "c2", "d2", "d2"]);
    // Wiederholung: Andromr setzt das |: der zweiten Hälfte rechts an den Takt – es gehört an den Anfang
    expect(t.song.bars.map((b) => b.repeatStart)).toEqual([false, false, false, false, false, true, false, false]);
    const second = readXmlImport(BOURLESQUE, { voice: 1 }).tunes[0].tune;
    expect(second.voice).toBe(1);
    expect(ids(second.song).slice(0, 5)).toEqual(["h1", "g1", "c2", "g1", "h1"]);
    expect(second.song.bars[0].events.map((e) => e.kind)).toEqual(["rest"]);
    expect(second.song.bars.map((b) => b.length)).toEqual(t.song.bars.map((b) => b.length));
  });

  it("Fine und Da Capo: aus der Fermate selbst erkannt und so gespielt, ohne Auswahl", () => {
    const item = readXmlImport(BOURLESQUE).tunes[0];
    expect(item.suggestFine).toBe(4);
    const d = defaultData();
    const [o] = addOwnSongs(d, [{ item, shift: 0 }]);
    expect(o.fine).toBeUndefined();
    expect(o.dc).toBeUndefined();
    const e = readOwn(o);
    expect(e.autoJumps).toEqual({ fine: 4, dc: true });
    expect(e.song!.bars[4].fine).toBe(true);
    expect(e.song!.bars[7].jump).toBe("dc");
    const a = [0, 1, 2, 3, 4];
    expect(playOrder(e.song!)).toEqual([...a, ...a, 5, 6, 7, 5, 6, 7, ...a]);
    // zweite Stimme: dieselben Sprünge
    expect(playOrder(readOwn(o, 1).song!)).toEqual(playOrder(e.song!));
    // Ohne Fermate am Abschnittsende kein Vorschlag
    expect(readXmlImport(score([n("C", 5, 4), n("D", 5, 4)])).tunes[0].suggestFine).toBeUndefined();
  });

  it("Fine und Da Capo von Hand: abgewählt (dc: false) oder anders gesetzt, auch nach Sicherung", () => {
    const item = readXmlImport(BOURLESQUE).tunes[0];
    const d = defaultData();
    const [o] = addOwnSongs(d, [{ item, shift: 0 }]);
    o.dc = false;
    expect(readOwn(o).song!.bars.some((b) => b.fine || b.jump)).toBe(false);
    const back = normalizeData(JSON.parse(JSON.stringify(d)));
    expect(back.ownSongs[0].dc).toBe(false);
    o.dc = true;
    o.fine = 2;
    const s = readOwn(o).song!;
    expect(s.bars.findIndex((b) => b.fine)).toBe(2);
  });

  it("beide Stimmen: gleich lange Takte, untereinander gesetzt mit gleichen Einsätzen", () => {
    const d = defaultData();
    const [o] = addOwnSongs(d, [{ item: readXmlImport(BOURLESQUE).tunes[0], shift: 0 }]);
    const e = readOwn(o);
    const songs = ownVoiceSongs(e);
    expect(songs).toHaveLength(2);
    expect(sameBars(songs)).toBe(true);
    const [l1, l2] = layoutVoices(songs, { width: 360 });
    expect(l2.systems.map((s) => s.bars.map((b) => b.index))).toEqual(l1.systems.map((s) => s.bars.map((b) => b.index)));
    l1.systems.forEach((sy, k) =>
      sy.bars.forEach((bl, bi) => {
        const bl2 = l2.systems[k].bars[bi];
        expect([bl2.x0, bl2.x1]).toEqual([bl.x0, bl.x1]);
        expect(bl.xs).toHaveLength(songs[0].bars[bl.index].events.length);
        expect(bl2.xs).toHaveLength(songs[1].bars[bl.index].events.length);
        // gleicher Einsatz → gleiche Stelle
        songs[0].bars[bl.index].events.forEach((ev, q) => {
          const q2 = songs[1].bars[bl.index].events.findIndex((x) => Math.abs(x.offset - ev.offset) < 1e-6);
          if (q2 >= 0 && !(songs[1].bars[bl.index].events.length === 1 && songs[1].bars[bl.index].events[0].kind === "rest"))
            expect(bl2.xs[q2]).toBeCloseTo(bl.xs[q], 6);
        });
      }),
    );
    const other = withIdBase(songs[1], 100_000);
    const eng = engraveVoices([songs[0], other], { width: 360 });
    expect(eng.systems.length).toBe(l1.systems.length);
    expect(eng.systems[0].svg).toContain('class="voice2"');
    expect(eng.systems[0].staffBottom).toBeGreaterThan(4);
    expect(eng.systems[0].svg).toContain('data-id="100001"');
    // Duett-Zeitplan: die zweite Stimme klingt mit
    const tl = withVoices(buildTimeline(songs[0]), [other]);
    expect(tl.accomp).toHaveLength(1);
    expect(tl.accomp![0].length).toBeGreaterThan(10);
    expect(tl.accomp![0].every((t) => t.ids.every((i) => i > 100_000))).toBe(true);
    expect(sameBars([songs[0], { ...songs[1], bars: songs[1].bars.slice(1) }])).toBe(false);
  });

  it("Fine, D.C. al Fine und Segno aus Text und <sound>", () => {
    const words = (w: string) => `<direction placement="below"><direction-type><words>${w}</words></direction-type></direction>`;
    const s1 = readXmlImport(score([n("C", 5, 4), `${n("D", 5, 4)}${words("Fine")}`, n("E", 5, 4), `${n("F", 5, 4)}${words("Da Capo al Fine")}`])).tunes[0].tune.song;
    expect(s1.bars.map((b) => [!!b.fine, b.jump ?? null])).toEqual([
      [false, null],
      [true, null],
      [false, null],
      [false, "dc"],
    ]);
    expect(playOrder(s1)).toEqual([0, 1, 2, 3, 0, 1]);
    const s2 = readXmlImport(
      score([n("C", 5, 4), `<direction><direction-type><segno/></direction-type><sound segno="s1"/></direction>${n("D", 5, 4)}`, `${n("E", 5, 4)}<sound fine="yes"/>`, `${n("F", 5, 4)}<sound dalsegno="s1"/>`]),
    ).tunes[0].tune.song;
    expect(s2.bars[1].segno).toBe(true);
    expect(playOrder(s2)).toEqual([0, 1, 2, 3, 1, 2]);
  });
});

