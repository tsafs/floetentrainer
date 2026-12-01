// Inhalt der Übungen (siehe ./exercises.ts), zusammengestellt nach gängiger Praxis im Blockflötenunterricht
// (lange Töne, Bindungen über den Bruch, Daumen-Oktaven, Artikulation du/tu und dü-gü, rhythmische Diminution,
// Gabelgriffe, Dreiklänge und Terzen, Kadenzen, Sequenzen und Modulationen; vgl. Linde, Heyens, Staeps,
// Dolmetsch Recorder Method). Tonumfang c¹–d³ (ABC: C bis d'), jede Übung 16–24 Takte. Geprüft in
// tests/unit/exercises.test.ts.
import type { ExerciseDef } from "./exercises";

export const EXERCISE_DATA: ExerciseDef[] = [
  {
    category: "Lange Töne & Atem",
    level: "Einsteiger",
    abc: `X:1
T:Lange Töne in der Mittellage
N:Jeden Ton vier Schläge lang mit weichem "du" anstoßen, ruhig und gleichmäßig ausatmen und den Ton bis zum Ende gerade halten.
M:4/4
L:1/4
Q:1/4=60
K:C
G4 | A4 | B4 | c4 |
d4 | c4 | B4 | A4 |
G4 | E4 | D4 | C4 |
G2 A2 | B2 c2 | d2 B2 | G4 |]
`,
  },
  {
    category: "Lange Töne & Atem",
    level: "Fortgeschritten",
    abc: `X:2
T:Atembogen über zwei Oktaven
N:Jeden Ton zwei Takte lang halten (Haltebogen), tief und hoch im Oktavabstand mit gleicher Klangqualität, ab e² Daumenloch halb öffnen.
M:4/4
L:1/4
Q:1/4=56
K:G
D4- | D4 | d4- | d4 |
E4- | E4 | e4- | e4 |
G4- | G4 | g4- | g4 |
A4 | a4 | B4 | b4 |
d4 | g4 | d4 | G4 |]
`,
  },
  {
    category: "Lange Töne & Atem",
    level: "Anspruchsvoll",
    abc: `X:3
T:Chromatische lange Töne bis d³
N:Jeden hohen Ton drei Schläge lang ruhig und intonationssicher halten, mit wenig, aber gut gestütztem Atem und präzisem Daumen (Daumenloch nur einen Spalt offen).
M:3/4
L:1/4
Q:1/4=60
K:C
e3 | f3 | ^f3 | g3 |
^g3 | a3 | _b3 | b3 |
c'3 | ^c'3 | d'3- | d'3 |
d'3 | c'3 | b3 | a3 |
g3 | e3 | d3 | c3 |
G3 | E3 | C3- | C3 |]
`,
  },
  {
    category: "Bindungen (legato)",
    level: "Einsteiger",
    abc: `X:4
T:Gebundene Sekunden
N:Nur den ersten Ton jedes Bogens anstoßen, dann die Finger genau gleichzeitig bewegen und gleichmäßig weiterblasen; beim Übergang d²–e² nur den Daumen leicht öffnen.
M:4/4
L:1/8
Q:1/4=72
K:C
(G2A2 B2A2) | G4 G4 | (A2B2 c2B2) | A4 A4 |
(B2c2 d2c2) | B4 B4 | (c2d2 e2d2) | c4 c4 |
(d2c2 B2A2) | (G2A2 B2c2) | (d2B2 G2E2) | D8 |
(D2E2 G2A2) | (B2A2 G2E2) | (D2E2 G2E2) | D8 |]
`,
  },
  {
    category: "Bindungen (legato)",
    level: "Fortgeschritten",
    abc: `X:5
T:Legato über den Bruch (d²–e²)
N:Gebundene Übergänge zwischen d² und e² ohne Knick im Ton spielen: Daumen und Finger exakt gleichzeitig bewegen, die Luft nicht unterbrechen.
M:4/4
L:1/8
Q:1/4=66
K:G
(d2e2) (d2e2) | (d4 e4) | (c2d2 e2d2) | c8 |
(B2c2 d2e2) | (d2c2 B2A2) | (G2B2 d2e2) | d8 |
(e2d2 e2f2) | (g2f2 e2d2) | (e2g2 f2d2) | e8 |
(d2e2 f2g2) | (a2g2 f2e2) | (d2B2 G2B2) | G8 |]
`,
  },
  {
    category: "Bindungen (legato)",
    level: "Anspruchsvoll",
    abc: `X:6
T:Legato-Bögen mit weiten Sprüngen
N:Lange Bögen über den Bruch und Oktavbindungen bis d³: Luftstrom für die tiefen Töne weich zurücknehmen, für die hohen leicht beschleunigen, ohne neu anzustoßen.
M:4/4
L:1/16
Q:1/4=72
K:D
(d2e2 f2e2) (d2e2 f2g2) | (a2f2 d2A2) (B2d2 e2f2) | (defe defg) (afdA Bdef) | (g2e2 c2A2) d8 |
(A2a2 B2b2) (c2c'2 d2d'2) | (d'2a2 f2d2) (a2f2 d2A2) | (FAdf adfa) (gfed cBAG) | (F8 D8) |
(e2f2 g2f2) (e2f2 g2a2) | (b2g2 e2B2) (c2e2 f2g2) | (efge efga) (bgeB cefg) | (a4 c'4 d'8) |
(d'c'ba gfed) (c'bag fedc) | (B2d2 g2b2) (a2f2 e2c2) | (d2f2 a2d'2) (c'2a2 e2c2) | d16 |]
`,
  },
  {
    category: "Sprünge hoch und tief",
    level: "Einsteiger",
    abc: `X:7
T:Oktavsprünge mit dem Daumen
N:Tiefen und hohen Ton im Oktavabstand gleich schön klingen lassen; für die hohe Oktave das Daumenloch nur halb öffnen und etwas schneller blasen, für den tiefen Ton weich bleiben.
M:4/4
L:1/4
Q:1/4=69
K:C
D2 d2 | D2 d2 | E2 e2 | E2 e2 |
G2 g2 | G2 g2 | A2 a2 | A2 a2 |
e2 E2 | g2 G2 | a2 A2 | G4 |
C2 c2 | E2 e2 | G2 g2 | c4 |]
`,
  },
  {
    category: "Sprünge hoch und tief",
    level: "Fortgeschritten",
    abc: `X:8
T:Hoch und tief im Wechsel
N:Hohe und tiefe Töne abwechselnd (e²–d¹, d²–e¹ usw.) mit leichter "du"-Zunge spielen; der Daumen arbeitet bei jedem Wechsel, die übrigen Finger bleiben nah an den Löchern.
M:4/4
L:1/8
Q:1/4=80
K:G
eDdE eDdE | fEeF fEeF | gGfF eEdD | G2 g2 G4 |
dDeE fFgG | aAgG fFeE | dBcA BGAF | G2 B2 d2 g2 |
BbAa GgFf | EeDd e2 D2 | dDeE dDeE | gGfF g4 |
eAeA dGdG | cFcF BEBE | AdGd FdEd | G8 |]
`,
  },
  {
    category: "Sprünge hoch und tief",
    level: "Anspruchsvoll",
    abc: `X:9
T:Weite Sprünge bis c³ und d³
N:Sprünge über zwei Oktaven (c¹–c³, d¹–d³) sauber treffen: Daumenstellung und Luftgeschwindigkeit für jeden Ton vorbereiten, zuerst langsam, dann im Zieltempo.
M:2/4
L:1/16
Q:1/4=66
K:C
C2c'2 D2d'2 | E2e2 G2g2 | c'2C2 b2D2 | a2E2 g2F2 |
CcGc' EegC | d'dDd bBgG | c'cCc' aAc'A | d'4 D4 |
EeFf GgAa | Bbc'c d'dc'c | bBaA gGfF | e2E2 c'4 |
Gc'Gd' Gc'Gb | Ac'Ad' Ac'Aa | Cc'Dd' Ec'Gc' | c'8 |]
`,
  },
  {
    category: "Zunge & Artikulation",
    level: "Einsteiger",
    abc: `X:10
T:Tonrepetition mit du
N:Alle Töne mit weichem "du" anstoßen, die Luft zwischen den Tönen nicht abreißen lassen (die Zunge unterbricht nur kurz den Luftstrom).
M:4/4
L:1/8
Q:1/4=80
K:G
G2G2 G2G2 | GGGG G4 | A2A2 A2A2 | AAAA A4 |
B2B2 B2B2 | BBBB B4 | c2c2 c2c2 | cccc c4 |
d2d2 d2d2 | dddd d4 | BBAA GGAA | B2B2 A4 |
GGGG AAAA | BBBB cccc | dcBA BAGA | G8 |]
`,
  },
  {
    category: "Zunge & Artikulation",
    level: "Fortgeschritten",
    abc: `X:11
T:Doppelzunge dü-gü auf Repetitionen
N:Sechzehntel mit Doppelzunge "dü-gü-dü-gü" spielen; das "gü" soll genauso klar und laut klingen wie das "dü", zuerst langsam (Q:1/4=60), dann steigern.
M:2/4
L:1/16
Q:1/4=76
K:D
dddd dddd | d4 d4 | eeee eeee | e4 e4 |
ffff ffff | f4 f4 | dddd eeee | ffff e4 |
AAAA dddd | ffff aaaa | gggg eeee | c4 e4 |
dddd cccc | BBBB AAAA | dfed cedc | d8 |]
`,
  },
  {
    category: "Zunge & Artikulation",
    level: "Anspruchsvoll",
    abc: `X:12
T:Doppelzunge in Läufen und Sprüngen
N:Schnelle Sechzehntel durchgehend mit "dü-gü" (bei Sprüngen "tü-kü"), Zunge und Finger exakt synchron; auch die Daumensprünge G¹–g² bis c³ in der Doppelzunge sauber halten.
M:4/4
L:1/16
Q:1/4=96
K:G
GABc dcBA GABc dcBA | Bcde fedc Bcde fedc | dddd eeee ffff gggg | abag fgfe dedc BcBA |
GGBB ddgg ddBB GGBB | AAcc eeaa eecc AAcc | BBdd ggbb aaff ddAA | G4 B4 d4 g4 |
gfga gfga gfed cBAG | FGAB cdef gabc' d'4 | d'c'ba gfed c'bag fedc | BdBd AcAc GBGB FAFA |
GdGd GeGe GfGf GgGg | GaGa GbGb Gc'Gc' d'4 | bgdB agdA gdBG FDFA | G16 |]
`,
  },
  {
    category: "Rhythmus: langsam bis schnell",
    level: "Einsteiger",
    abc: `X:13
T:Von Halben zu Achteln
N:Dasselbe Tonmuster erst in Halben, dann in Vierteln, dann in Achteln spielen; das Grundtempo bleibt gleich, nur die Notenwerte werden kürzer.
M:4/4
L:1/8
Q:1/4=72
K:C
G4 A4 | B4 c4 | c4 B4 | A4 G4 |
G2A2 B2c2 | c2B2 A2G2 | G2A2 B2c2 | c2B2 A2G2 |
GABc cBAG | GABc cBAG | GABc dcBA | G8 |
DEGA BAGE | DEGA B4 | cBAG ABcB | c8 |]
`,
  },
  {
    category: "Rhythmus: langsam bis schnell",
    level: "Fortgeschritten",
    abc: `X:14
T:Diminution: Halbe bis Sechzehntel
N:Ein gebrochener Akkord in G-Dur wird schrittweise schneller (Halbe, Viertel, Achtel, Triolen, Sechzehntel); das Metrum bleibt streng gleich, ein Metronom hilft.
M:4/4
L:1/16
Q:1/4=72
K:G
d8 B8 | G8 B8 | c8 A8 | F8 A8 |
d4B4 G4B4 | c4A4 F4A4 | B4G4 E4G4 | A4F4 D4F4 |
d2B2G2B2 c2A2F2A2 | B2G2E2G2 A2F2D2F2 | (3d2B2G2 (3B2G2B2 (3c2A2F2 (3A2F2A2 | (3B2G2E2 (3G2E2G2 (3A2F2D2 (3F2D2F2 |
dBGB cAFA BGEG AFDF | dBGB cAFA G8 | dBGB dBGB cAFA cAFA | BGEG AFDF G8 |]
`,
  },
  {
    category: "Rhythmus: langsam bis schnell",
    level: "Anspruchsvoll",
    abc: `X:15
T:Diminution über den Bruch in F-Dur
N:Das Motiv c²–g² mit Gabelgriff f² und Daumen vom langsamen Halben bis zu Sechzehnteln steigern; alle Wechsel über e²/f² sollen gleichmäßig klingen.
M:4/4
L:1/16
Q:1/4=80
K:F
c8 d8 | e8 f8 | g8 f8 | e8 d8 |
c4d4 e4f4 | g4f4 e4d4 | c4e4 g4e4 | f4d4 c8 |
c2d2e2f2 g2f2e2d2 | c2e2g2e2 f2d2b2g2 | (3c2d2e2 (3f2g2a2 (3g2f2e2 (3d2c2B2 | (3c2e2g2 (3c'2g2e2 (3f2a2c'2 (3a2f2c2 |
cdef gfed cdef gfed | cegc' gfed fac'a fdcB | cdef gabc' d'c'ba gfed | c4A4 F8 |]
`,
  },
  {
    category: "Gabelgriffe & Halbtöne",
    level: "Einsteiger",
    abc: `X:16
T:F und B: die ersten Gabelgriffe
N:Die Gabelgriffe f¹ und b¹ langsam und mit ruhigem Atem spielen; prüfen, dass die Finger alle Löcher dicht schließen und der Ton sauber klingt.
M:4/4
L:1/4
Q:1/4=69
K:F
F4 | G4 | A4 | B4 |
A2 G2 | F4 | B2 A2 | G2 F2 |
F2 A2 | c2 A2 | B2 G2 | A4 |
G2 B2 | A2 F2 | G2 E2 | F4 |]
`,
  },
  {
    category: "Gabelgriffe & Halbtöne",
    level: "Fortgeschritten",
    abc: `X:17
T:Fis, Gis, Es: chromatische Wege
N:Halbtonschritte mit Gabel- und Halbgriffen (fis¹, gis¹, b¹, es², cis²) langsam und tonrein verbinden; auf gleichmäßige Lautstärke zwischen normalen und gegabelten Griffen achten.
M:4/4
L:1/8
Q:1/4=72
K:C
E2^F2 G2^F2 | E2^F2 G4 | G2^G2 A2^G2 | G2^G2 A4 |
d2_e2 =e2_e2 | d2_e2 d4 | A2_B2 =B2_B2 | A2_B2 A4 |
C^CD^D E=F^FG | ^GA^AB c^cd^d | ed^c=c B_BA_A | G^F=FE _ED^C=C |
^F2G2 ^G2A2 | _B2A2 _e2d2 | ^c2d2 ^f2g2 | c8 |]
`,
  },
  {
    category: "Gabelgriffe & Halbtöne",
    level: "Anspruchsvoll",
    abc: `X:18
T:Gabelgriffe im schnellen Lauf (B-Dur)
N:Schnelle Läufe in B-Dur mit vielen Gabelgriffen (b¹, es¹, es², f², as¹): Griffwechsel vorher langsam üben, dann gleichmäßig im Tempo und ohne Verwischen spielen.
M:4/4
L:1/16
Q:1/4=88
K:Bb
FGAB cBAG FGAB cdef | gfed cBAG FEDC DEFG | BdBF BdBF AcAF AcAF | GBeB GBeB FAcA FAcA |
EFGA BAGF EFGA B4 | cdef gfed cdef g4 | agfe dcBA GFED C4 | DFBd fdBF B8 |
B_AGF EFG_A BcB_A G4 | ^FGAB cBAG ^FGAG ^F4 | d_ed=e f=ed_e d_ed=e f4 | fedc BAGF EGce d4 |
BcdB ecAF dBGE CEFA | Bdfb afdB cegc' afcA | B2d2f2b2 a2f2c2A2 | B16 |]
`,
  },
  {
    category: "Hohe Töne (Daumen)",
    level: "Fortgeschritten",
    abc: `X:19
T:Daumen halb offen: e² bis b²
N:Hohe Töne ab e² mit halb geöffnetem Daumenloch (Daumen leicht anwinkeln) spielen; der Daumen bleibt auf der Flöte und rollt nur, die Luft etwas schneller, aber nicht lauter.
M:3/4
L:1/8
Q:1/4=76
K:G
d2 e2 d2 | e2 f2 e2 | f2 g2 f2 | g6 |
g2 a2 g2 | a2 b2 a2 | g2 f2 e2 | d6 |
Bd ef ge | dB ce dB | de fg af | g6 |
ag fe dc | BA Bc de | de fg af | g6 |]
`,
  },
  {
    category: "Hohe Töne (Daumen)",
    level: "Anspruchsvoll",
    abc: `X:20
T:Die höchsten Töne: h², c³, cis³, d³
N:Den obersten Bereich bis d³ mit sehr kleiner Daumenöffnung und gut gestützter, schneller Luft spielen; zuerst die Griffe langsam, dann die Achtelpassagen im Tempo.
M:4/4
L:1/8
Q:1/4=72
K:D
a2 b2 a2 b2 | a2 b2 c'4 | b2 c'2 b2 c'2 | b2 c'2 d'4 |
d'c'ba gfed | efga bc'd'2 | d'bgb d'bgb | c'aea c'aea |
bgdg bgdg | afdf a4 | d'2 a2 f2 a2 | d'ad'a d'4 |
c'ac'a =c'4 | bgbg d'4 | d'c'ba gfed | d8 |]
`,
  },
  {
    category: "Dreiklänge & Terzen",
    level: "Einsteiger",
    abc: `X:21
T:Gebrochene Terzen und Dreiklänge in C
N:Erst Terzen auf- und abwärts, dann die Dreiklänge C-, F- und G-Dur; langsam und mit klarer Zunge, das Gabel-f¹ ruhig greifen.
M:4/4
L:1/8
Q:1/4=80
K:C
C2E2 D2F2 | E2G2 F2A2 | G2B2 A2c2 | B2d2 c4 |
c2A2 B2G2 | A2F2 G2E2 | F2D2 E2C2 | D2E2 C4 |
C2E2 G2E2 | C2E2 G4 | F2A2 c2A2 | F2A2 c4 |
G2B2 d2B2 | G2B2 d4 | c2G2 E2G2 | c8 |]
`,
  },
  {
    category: "Dreiklänge & Terzen",
    level: "Fortgeschritten",
    abc: `X:22
T:Terzen und Arpeggien in G-Dur
N:Terzenketten in Achteln, danach die Dreiklänge der Stufen I, V7, vi und IV über zwei Oktaven; Sprünge über den Bruch flüssig mit dem Daumen verbinden.
M:4/4
L:1/8
Q:1/4=88
K:G
GBAc Bdce | dfeg fage | gefd ecdB | cABG AFG2 |
DGBd gdBG | DFAd fdAF | EGBe gebG | CEGc ecGE |
DFAc dcAF | G2B2 d2g2 | bgdB GBdg | afdA FAdf |
gebG EGBe | c'gec Gceg | afdc AFDF | G8 |]
`,
  },
  {
    category: "Dreiklänge & Terzen",
    level: "Anspruchsvoll",
    abc: `X:23
T:Arpeggien durch die Tonarten
N:Schnelle Sechzehntel-Arpeggien in C-Dur, d-Moll, e-Moll, F-Dur, G-Dur, a-Moll und mit Zwischendominanten (D7, E-Dur); Gabelgriffe und hohe Töne bis d³ gleichmäßig einbinden.
M:4/4
L:1/16
Q:1/4=80
K:C
CEGc egc'g ecGE CEGc | DFAd fad'a fdAF DFAd | EGBe gbge BGEG E4 | FAcf ac'af cAFA F4 |
GBdg bd'bg dBGB G4 | Acea c'aec AceA E4 | GBdf gfdB GBdf gfdB | c'gec GECE C8 |
D^FAc d^fad' c'a^fd cA^FD | GBdg bgdB GBdg b4 | E^GBe ^gb^ge B^GE^G A4 | Acea c'aec Acec A4 |
FAcf acfc dBGB c4 | c'gec Gceg c'bag fedB | cegc' d'bgd ecGE DGBd | c16 |]
`,
  },
  {
    category: "Melodische Übungen",
    level: "Einsteiger",
    abc: `X:24
T:Kadenz in C-Dur: I–IV–V–I
N:Zuerst die Akkorde C–F–G–C als gebrochene Dreiklänge, dann eine kleine Melodie über dieselbe Kadenz; hören, wie jeder Takt zur Harmonie passt.
M:4/4
L:1/4
Q:1/4=80
K:C
C E G E | F A c A | G B d B | c4 |
c G E G | c A F A | B G d B | c4 |
E D C E | F G A2 | G A B d | c2 G2 |
A G F A | G F E D | E2 D2 | C4 |]
`,
  },
  {
    category: "Melodische Übungen",
    level: "Einsteiger",
    abc: `X:25
T:G-Dur und die Paralleltonart e-Moll
N:Kadenz in G-Dur, dann dieselbe Kadenz in der Paralleltonart e-Moll (mit dis als Leitton) und zurück nach G-Dur; den Wechsel von Dur nach Moll bewusst hören.
M:3/4
L:1/8
Q:1/4=96
K:G
G2 B2 d2 | c2 e2 c2 | d2 f2 a2 | g6 |
B2 A2 G2 | c2 B2 A2 | A2 F2 D2 | G6 |
E2 G2 B2 | A2 c2 e2 | B2 ^d2 f2 | e6 |
g2 f2 e2 | c2 B2 A2 | B4 ^D2 | E6 |
GBdBGB | cegecA | dcAFDF | G6 |]
`,
  },
  {
    category: "Melodische Übungen",
    level: "Fortgeschritten",
    abc: `X:26
T:Quintfallsequenz in F-Dur
N:Die Quintfallsequenz F–B–e°–a–d–g–C–F erst als Arpeggien, dann als absteigende Melodiesequenz spielen; jede Wiederholung des Modells eine Stufe tiefer genau gleich artikulieren.
M:4/4
L:1/8
Q:1/4=88
K:F
FAcA Bdfd | EGBG Acec | DFAF GBdB | CEGB A4 |
c'afa d'bfb | bgeg c'aea | afdf bgdg | gece f4 |
fgaf efge | defd cdec | BcdB ABcA | GABG F4 |
FAcf Bdfd | CEGB cegb | agfe dcBG | F8 |]
`,
  },
  {
    category: "Melodische Übungen",
    level: "Fortgeschritten",
    abc: `X:27
T:Von D-Dur zur Dominante A-Dur und zurück
N:Kadenz in D-Dur, Modulation über E7 (mit gis) nach A-Dur und über A7 (mit g) zurück nach D-Dur; die neuen Leittöne gis und cis bewusst intonieren.
M:4/4
L:1/8
Q:1/4=92
K:D
D2F2 A2d2 | G2B2 d2B2 | A2c2 e2c2 | d8 |
fedc BcdB | E^GBd e4 | ceac' b^gfe | a8 |
A2c2 e2a2 | d2f2 a2f2 | e2^g2 b2d'2 | a2e2 c2A2 |
Aceg aged | cgfe dcBA | GBdB Acec | d8 |]
`,
  },
  {
    category: "Melodische Übungen",
    level: "Fortgeschritten",
    abc: `X:28
T:a-Moll mit Leitton gis und Ausflug nach C-Dur
N:Kadenz i–iv–V–i in a-Moll mit gis (harmonisch Moll, übermäßige Sekunde f–gis), Ausflug in die Paralleltonart C-Dur und Rückkehr nach a-Moll.
M:3/4
L:1/8
Q:1/4=88
K:Am
A2 c2 e2 | d2 f2 a2 | E2 ^G2 B2 | A6 |
cBA^GAB | cdefed | ef^ga^ge | a6 |
a^gfedc | BA^GABc | dB^GB E2 | A6 |
c2 e2 g2 | f2 a2 c'2 | G2 B2 d2 | c6 |
cBABce | dfafdB | e^gb^geB | cB^GB A2 |]
`,
  },
  {
    category: "Melodische Übungen",
    level: "Anspruchsvoll",
    abc: `X:29
T:d-Moll-Etüde mit Quintfall
N:Quintfallsequenz d–g–C–F–B–e°–A–d als Sechzehntel-Arpeggien, harmonisches d-Moll mit cis, weite Sprünge bis d³; zuerst mit Bindungen in Zweiergruppen, dann mit Doppelzunge.
M:4/4
L:1/16
Q:1/4=76
K:Dm
DFAd fdAF GBdg bgdB | CEGc egc'g FAcf ac'af | Bdfb afdB EGBe gebG | A^ceg ag^ce d8 |
defg agfe d^cde fgab | c'bag fedc BAGF EDEF | D^CDE FGAB ^cdef g4 | a^cea fdAd ^cAEA D4 |
dd'ad' cc'gc' Bbfb Aaea | Ggdg Ffcf EeBe ^C^cA^c | DFAd FAdf Adfa dfad' | d'afd ^c'aeA d8 |
GBdg bgdB A^cea ^c'ae^c | dfad' afdA FAdf a4 | gfed ^cdef ed^cB A4 | d16 |]
`,
  },
];
