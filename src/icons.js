import { memo } from 'react';
import Svg, { G, Path, Circle, Ellipse, Rect } from 'react-native-svg';

// Icone disegnate del gioco: niente emoji, così sono uguali su iPhone, Android e web.
// Ogni icona è un gruppo SVG in una griglia 100×100, con lo stesso contorno marrone scuro:
// <Icon name="tomato" size={24} /> la disegna da sola; ICON[name]() la inserisce dentro un altro <Svg> (la pizza).

const O = '#3b2417';   // contorno (legno scuro)
const SW = 4;          // spessore del contorno
const CREAM = '#fff4e0';
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
const out = { stroke: O, strokeWidth: SW, strokeLinejoin: 'round' };

// Linea con il bordo: prima una passata scura più larga, poi il colore sopra.
const Stroke = ({ d, color, w }) => (
  <G>
    <Path d={d} stroke={O} strokeWidth={w + 2 * SW * 0.8} {...line} />
    <Path d={d} stroke={color} strokeWidth={w} {...line} />
  </G>
);

function starPath(cx, cy, ro, ri) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? ri : ro, a = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
  }
  return d + 'Z';
}
const STAR = starPath(50, 54, 44, 20);

// ---------- ingredienti (stesso ordine di T in data.js) ----------
const tomato = () => (
  <G>
    <Circle cx={50} cy={57} r={34} fill="#e0432b" {...out} />
    <Path d="M28 52 A24 24 0 0 1 40 34" stroke="#ff9b7d" strokeWidth={6} {...line} />
    <Path d="M50 34 L36 30 L46 26 L42 16 L52 23 L62 16 L58 27 L68 31 L56 34 L50 42 Z" fill="#2f8f4e" {...out} strokeWidth={3} />
    <Path d="M51 22 Q52 12 58 8" stroke={O} strokeWidth={3.5} {...line} />
  </G>
);
const mozzarella = () => (
  <G>
    <Path d="M40 30 Q50 8 60 30 Z" fill="#fffdf7" {...out} />
    <Ellipse cx={50} cy={58} rx={36} ry={31} fill="#fffdf7" {...out} />
    <Path d="M18 64 Q50 96 82 64 Q70 82 50 83 Q30 82 18 64 Z" fill="#dde4ee" />
    <Ellipse cx={38} cy={46} rx={9} ry={6} fill="#fff" />
  </G>
);
// Basilico: una foglia sola, larga, lucida e nervata, come quelle sulla margherita.
const basilLeaf = (cx, cy, rx, ry, rot, fill, light, vein) => (
  <G transform={`translate(${cx} ${cy}) rotate(${rot})`}>
    <Path d={`M0 ${-ry} C${rx * 1.3} ${-ry * 0.5} ${rx * 1.15} ${ry * 0.7} 0 ${ry} C${-rx * 1.15} ${ry * 0.7} ${-rx * 1.3} ${-ry * 0.5} 0 ${-ry} Z`} fill={fill} {...out} strokeWidth={3} />
    <Path d={`M0 ${-ry + 4} C${-rx * 1.05} ${-ry * 0.4} ${-rx * 0.95} ${ry * 0.55} 0 ${ry - 3} Z`} fill={light} />
    <Path d={`M0 ${ry - 2} L0 ${-ry + 5} M0 ${-ry * 0.35} Q${-rx * 0.45} ${-ry * 0.22} ${-rx * 0.75} ${ry * 0.02} M0 ${-ry * 0.35} Q${rx * 0.45} ${-ry * 0.22} ${rx * 0.75} ${ry * 0.02} M0 ${ry * 0.15} Q${-rx * 0.45} ${ry * 0.28} ${-rx * 0.7} ${ry * 0.5} M0 ${ry * 0.15} Q${rx * 0.45} ${ry * 0.28} ${rx * 0.7} ${ry * 0.5}`} stroke={vein} strokeWidth={2.2} {...line} />
  </G>
);
const basil = () => (
  <G transform="rotate(-18 50 52)">
    <Stroke d="M50 86 L50 98" color="#2f7d45" w={5} />
    {basilLeaf(50, 48, 26, 40, 0, '#2f9a52', '#5cc47a', '#1d6435')}
    <Ellipse cx={38} cy={30} rx={5} ry={9} transform="rotate(-20 38 30)" fill="#bdf0c9" opacity={0.8} />
  </G>
);
const mushroom = () => (
  <G>
    <Path d="M38 52 L35 84 Q50 93 65 84 L62 52 Z" fill="#f6ead2" {...out} />
    <Path d="M12 58 Q10 16 50 14 Q90 16 88 58 Q50 68 12 58 Z" fill="#b5651d" {...out} />
    <Circle cx={34} cy={36} r={6} fill="#e9c79a" />
    <Circle cx={58} cy={28} r={7} fill="#e9c79a" />
    <Circle cx={70} cy={46} r={5} fill="#e9c79a" />
    <Path d="M20 48 Q22 30 36 22" stroke="#d78b45" strokeWidth={4} {...line} />
  </G>
);
// Olive: una verde col peperone e una nera, con due foglie d'ulivo.
const olives = () => (
  <G>
    <Path d="M50 30 C40 18 26 12 12 14 C20 26 34 32 50 30 Z" fill="#8aa37a" {...out} strokeWidth={3} />
    <Path d="M50 30 C58 16 72 8 88 8 C82 22 68 30 50 30 Z" fill="#6f8c5e" {...out} strokeWidth={3} />
    <Ellipse cx={66} cy={58} rx={19} ry={25} transform="rotate(22 66 58)" fill="#2b2530" {...out} />
    <Ellipse cx={61} cy={47} rx={4} ry={7} transform="rotate(22 61 47)" fill="#6d6478" />
    <Ellipse cx={37} cy={64} rx={19} ry={25} transform="rotate(-18 37 64)" fill="#7f9c2e" {...out} />
    <Ellipse cx={40} cy={52} rx={7} ry={7.5} fill="#d6402b" stroke={O} strokeWidth={2.5} />
    <Ellipse cx={29} cy={72} rx={4} ry={8} transform="rotate(-18 29 72)" fill="#b4cf5e" />
  </G>
);
const chili = () => (
  <G>
    <Path d="M30 34 C24 62 44 86 86 90 C64 76 56 58 54 34 Z" fill="#d6402b" {...out} />
    <Path d="M38 44 C38 62 48 74 64 82" stroke="#ff8c6e" strokeWidth={4} {...line} />
    <Path d="M24 36 Q40 24 58 32 L54 40 Q40 36 28 42 Z" fill="#2f8f4e" {...out} strokeWidth={3} />
    <Stroke d="M42 28 Q40 16 50 8" color="#2f8f4e" w={5} />
  </G>
);
const pineapple = () => (
  <G>
    <Path d="M50 38 L34 8 L45 20 L50 2 L55 20 L66 8 Z" fill="#2f8f4e" {...out} strokeWidth={3} />
    <Ellipse cx={50} cy={64} rx={27} ry={31} fill="#f4b942" {...out} />
    {[[42, 46], [58, 46], [34, 59], [50, 59], [66, 59], [42, 72], [58, 72], [50, 85]].map(([x, y]) => (
      <Path key={x + '-' + y} d={`M${x - 6} ${y - 4} L${x} ${y + 3} L${x + 6} ${y - 4}`} stroke="#b9780f" strokeWidth={3} {...line} />
    ))}
  </G>
);
// Aglio: testa a spicchi con le venature viola e le radichette, più uno spicchio staccato.
const garlic = () => (
  <G>
    <Path d="M38 90 L36 97 M44 91 L43 98 M50 91 L50 98 M56 91 L57 97" stroke={O} strokeWidth={2.5} {...line} />
    <Path d="M46 14 C44 26 38 30 28 36 C14 44 10 62 18 76 C24 88 38 92 46 90 C56 92 68 88 74 76 C80 62 76 44 64 36 C56 30 50 26 46 14 Z" fill="#f7eefa" {...out} />
    <Path d="M46 30 C34 44 30 68 36 89 M46 30 C58 44 62 68 56 89 M46 32 L46 90" stroke="#c7b0d8" strokeWidth={3} {...line} />
    <Path d="M22 60 Q24 76 34 86 M70 60 Q68 76 58 86" stroke="#9d6cc0" strokeWidth={5} {...line} />
    <Path d="M42 16 L46 3 L50 16 Z" fill="#f7eefa" {...out} strokeWidth={3} />
    <Path d="M72 66 C84 62 94 74 90 90 C80 94 70 84 72 66 Z" fill="#fbf6ee" {...out} strokeWidth={3} />
    <Path d="M76 72 Q80 80 86 86" stroke="#9d6cc0" strokeWidth={3} {...line} />
  </G>
);
const anchovy = () => (
  <G transform="rotate(-18 50 50)">
    <Path d="M72 50 L92 34 L88 50 L92 66 Z" fill="#6d8aa3" {...out} />
    <Path d="M10 50 C28 28 62 30 76 50 C62 70 28 72 10 50 Z" fill="#9bb4c9" {...out} />
    <Path d="M22 42 C38 34 56 36 70 46" stroke="#5a7489" strokeWidth={3.5} {...line} />
    <Path d="M16 54 C34 64 56 64 70 55" stroke="#e6eef5" strokeWidth={4} {...line} />
    <Circle cx={23} cy={47} r={4} fill={O} />
  </G>
);
const eggplant = () => (
  <G>
    <Path d="M40 32 C18 42 12 72 30 86 C46 98 72 90 78 70 C84 52 68 44 62 34 Z" fill="#6b2d7a" {...out} />
    <Path d="M28 60 Q30 76 44 84" stroke="#a86bb8" strokeWidth={5} {...line} />
    <Path d="M34 36 Q44 20 66 30 Q68 42 58 43 Q50 35 42 44 Q32 44 34 36 Z" fill="#2f8f4e" {...out} strokeWidth={3} />
    <Stroke d="M52 26 Q54 14 64 9" color="#2f8f4e" w={5} />
  </G>
);
// Cipolla rossa: intera, con la punta secca e le radici, e una fetta ad anelli davanti.
const onion = () => (
  <G>
    <Path d="M58 92 L56 98 M64 93 L64 99 M70 92 L72 97" stroke={O} strokeWidth={2.5} {...line} />
    <Path d="M62 16 C56 30 32 36 32 62 C32 82 48 92 64 92 C80 92 94 82 94 62 C94 36 68 30 62 16 Z" fill="#a8406f" {...out} />
    <Path d="M62 26 C50 40 44 62 50 88 M62 26 C74 40 80 62 76 88" stroke="#d27aa3" strokeWidth={3} {...line} />
    <Path d="M58 18 Q62 4 70 8" stroke="#8a5a35" strokeWidth={4} {...line} />
    <Circle cx={28} cy={70} r={22} fill="#fbeef4" {...out} />
    <Circle cx={28} cy={70} r={15} fill="none" stroke="#b0548a" strokeWidth={3.5} />
    <Circle cx={28} cy={70} r={8} fill="none" stroke="#b0548a" strokeWidth={3.5} />
  </G>
);
const bacon = () => (
  <G>
    <Path d="M8 52 C20 34 34 56 48 38 C60 22 74 40 90 18 L94 50 C78 72 64 54 52 70 C38 88 24 66 12 86 Z" fill="#d9675c" {...out} />
    <Path d="M10 68 C22 52 36 72 50 54 C62 38 76 54 92 34" stroke="#fbe3d6" strokeWidth={8} {...line} />
    <Path d="M14 79 C24 66 34 80 46 68" stroke="#b04a40" strokeWidth={3.5} {...line} />
    <Path d="M56 48 C66 36 74 44 86 30" stroke="#b04a40" strokeWidth={3.5} {...line} />
  </G>
);
const egg = () => (
  <G>
    <Path d="M18 50 C12 28 36 14 54 18 C78 16 92 36 86 56 C90 78 66 90 48 86 C26 90 12 72 18 50 Z" fill="#fffdf7" {...out} />
    <Circle cx={52} cy={52} r={17} fill="#f4b942" stroke={O} strokeWidth={3} />
    <Circle cx={46} cy={46} r={5} fill="#ffe7a3" />
  </G>
);
const fries = () => (
  <G>
    {['M22 52 L15 22 L23 20 L30 52 Z', 'M30 50 L26 12 L35 11 L38 50 Z', 'M40 50 L40 6 L49 6 L49 50 Z',
      'M52 50 L56 10 L65 11 L61 50 Z', 'M62 52 L72 18 L80 21 L70 52 Z'].map((d) => (
      <Path key={d} d={d} fill="#f7d154" stroke={O} strokeWidth={3} strokeLinejoin="round" />
    ))}
    <Path d="M16 44 L84 44 L75 93 L25 93 Z" fill="#d6402b" {...out} />
    <Path d="M22 56 L78 56" stroke={CREAM} strokeWidth={5} {...line} />
  </G>
);
const wurstel = () => (
  <G>
    <Stroke d="M20 70 Q48 70 80 32" color="#c96a3c" w={22} />
    <Path d="M28 62 Q48 62 70 38" stroke="#e8996c" strokeWidth={4} {...line} opacity={0.8} />
    <Path d="M28 72 L33 64 L39 70 L44 61 L50 66 L55 56 L61 59 L64 50 L70 52 L72 43" stroke="#f4c430" strokeWidth={4} {...line} />
  </G>
);
const friarielli = () => (
  <G>
    <Stroke d="M50 94 L50 46 M50 72 L30 44 M50 64 L72 40" color="#4f8a3a" w={6} />
    <Path d="M50 84 C28 86 14 72 16 60 C32 60 46 70 50 84 Z" fill="#1f6436" {...out} strokeWidth={3} />
    <Path d="M50 80 C72 82 86 68 84 56 C68 56 54 66 50 80 Z" fill="#256f3e" {...out} strokeWidth={3} />
    {[[30, 38, 11], [50, 30, 13], [71, 35, 11]].map(([x, y, r]) => (
      <G key={x}>
        <Circle cx={x} cy={y} r={r} fill="#3c7a2e" stroke={O} strokeWidth={3} />
        <Circle cx={x - r * 0.35} cy={y - r * 0.3} r={r * 0.28} fill="#8cbf5a" />
        <Circle cx={x + r * 0.35} cy={y + r * 0.1} r={r * 0.24} fill="#8cbf5a" />
      </G>
    ))}
  </G>
);
const shrimp = () => (
  <G>
    <Path d="M70 30 C82 22 88 26 94 16" stroke={O} strokeWidth={2.5} {...line} />
    <Stroke d="M70 30 C40 16 16 44 28 66 C36 80 54 80 60 72" color="#f28a5b" w={20} />
    <Path d="M46 25 L44 37 M30 36 L38 44 M22 55 L34 56 M28 71 L38 65" stroke="#cf5a32" strokeWidth={3} {...line} />
    <Path d="M58 70 L78 60 L74 84 Z" fill="#e0663a" {...out} strokeWidth={3} />
    <Circle cx={66} cy={28} r={3.5} fill={O} />
  </G>
);

// Tonno: una scatoletta aperta con il pesce in etichetta e un trancio rosa sopra.
const tuna = () => (
  <G>
    <Rect x={14} y={44} width={72} height={44} rx={8} fill="#c9d3dc" {...out} />
    <Rect x={14} y={54} width={72} height={24} fill="#2a6db0" />
    <Path d="M30 66 C38 58 52 58 60 66 C52 74 38 74 30 66 Z M60 66 L70 59 L68 66 L70 73 Z" fill="#fff4e0" />
    <Ellipse cx={50} cy={44} rx={36} ry={10} fill="#e9eef2" {...out} />
    <Path d="M24 44 C26 30 42 24 54 28 C66 24 78 32 76 44 C64 50 36 50 24 44 Z" fill="#e8a08a" {...out} strokeWidth={3} />
    <Path d="M34 38 Q44 34 52 38 M52 34 Q62 32 68 38" stroke="#c9705e" strokeWidth={3} {...line} />
  </G>
);
// Carciofo: una palla di brattee a scaglie, verdi con la punta viola, e il gambo.
const bract = (x, y, w, h, fill) => (
  <G key={x + '-' + y}>
    <Path d={`M${x - w} ${y} Q${x - w} ${y - h * 0.7} ${x} ${y - h} Q${x + w} ${y - h * 0.7} ${x + w} ${y} Z`} fill={fill} stroke={O} strokeWidth={2.8} strokeLinejoin="round" />
    <Path d={`M${x - w * 0.35} ${y - h * 0.8} Q${x} ${y - h * 1.02} ${x + w * 0.35} ${y - h * 0.8}`} stroke="#8b4d8f" strokeWidth={3} {...line} />
  </G>
);
const artichoke = () => (
  <G>
    <Stroke d="M50 82 L52 97" color="#6f8f3e" w={9} />
    <Ellipse cx={50} cy={54} rx={34} ry={32} fill="#5d8a3a" {...out} />
    {[[30, 82, 12, 22], [50, 86, 13, 24], [70, 82, 12, 22]].map(([x, y, w, h]) => bract(x, y, w, h, '#6f9a45'))}
    {[[24, 64, 11, 22], [41, 68, 11, 24], [59, 68, 11, 24], [76, 64, 11, 22]].map(([x, y, w, h]) => bract(x, y, w, h, '#7fa94f'))}
    {[[33, 48, 11, 22], [50, 50, 12, 24], [67, 48, 11, 22]].map(([x, y, w, h]) => bract(x, y, w, h, '#90b95e'))}
    {[[42, 32, 10, 18], [58, 32, 10, 18]].map(([x, y, w, h]) => bract(x, y, w, h, '#a3c870'))}
  </G>
);
// Prosciutto crudo: una fetta ripiegata rosa con il bordo di grasso bianco.
const prosciutto = () => (
  <G>
    <Path d="M10 40 C22 22 40 34 52 24 C64 14 80 20 90 34 L86 70 C74 58 62 70 50 76 C36 84 22 70 12 78 Z" fill="#e2747a" {...out} />
    <Path d="M14 72 C24 64 36 76 50 70 C62 64 74 54 86 62" stroke="#fff1ea" strokeWidth={9} {...line} />
    <Path d="M24 44 C32 40 40 46 48 40 M56 32 C64 28 72 32 80 38 M30 58 C40 52 52 58 62 50" stroke="#c4525c" strokeWidth={3} {...line} />
    <Path d="M52 24 C46 40 50 56 50 76" stroke="#c4525c" strokeWidth={3} {...line} opacity={0.6} />
  </G>
);
// Rucola: foglie lunghe e frastagliate, verde scuro.
const rucolaLeaf = (rot) => (
  <G transform={`rotate(${rot} 50 88)`}>
    <Path d="M50 90 L50 22 C58 24 60 30 56 36 C66 34 68 42 60 46 C70 46 70 56 60 58 C68 60 66 68 56 68 C60 74 56 80 50 82 C44 80 40 74 44 68 C34 68 32 60 40 58 C30 56 30 46 40 46 C32 42 34 34 44 36 C40 30 42 24 50 22" fill="#3f7d32" {...out} strokeWidth={3} />
    <Path d="M50 88 L50 26" stroke="#9cc96b" strokeWidth={2.5} {...line} />
  </G>
);
const rucola = () => <G>{rucolaLeaf(-28)}{rucolaLeaf(24)}{rucolaLeaf(0)}</G>;
// Pistacchio: guscio color sabbia socchiuso, da cui spunta il seme verde.
const pistachioNut = (cx, cy, rot) => (
  <G transform={`translate(${cx} ${cy}) rotate(${rot})`}>
    <Path d="M0 -28 C20 -26 24 0 18 16 C12 30 -12 30 -18 16 C-24 0 -20 -26 0 -28 Z" fill="#ead8b4" {...out} />
    <Path d="M-9 -24 C-2 -14 2 -14 9 -24 C6 -8 4 4 0 10 C-4 4 -6 -8 -9 -24 Z" fill="#86b83a" stroke={O} strokeWidth={2.5} strokeLinejoin="round" />
    <Path d="M-2 -18 C-4 -10 -3 -2 0 4" stroke="#7a3f7a" strokeWidth={2.5} {...line} />
    <Path d="M-14 4 C-12 16 -6 22 2 24" stroke="#c9b48c" strokeWidth={3} {...line} />
  </G>
);
const pistachio = () => <G>{pistachioNut(33, 56, -20)}{pistachioNut(67, 50, 16)}</G>;
// Mortadella: fetta tonda rosa con i cubetti di grasso e i pistacchi.
const mortadella = () => (
  <G>
    <Circle cx={50} cy={52} r={38} fill="#f3a3a8" {...out} />
    <Circle cx={50} cy={52} r={31} fill="none" stroke="#e48890" strokeWidth={2} />
    {[[36, 40], [60, 36], [48, 56], [68, 58], [32, 64], [54, 74]].map(([x, y]) => <Rect key={x} x={x - 4} y={y - 3} width={8} height={6} rx={2} fill="#fff5f0" />)}
    {[[44, 32], [70, 46], [38, 52], [60, 64]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={2.6} fill="#7fb03a" />)}
    <Path d="M24 40 A30 30 0 0 1 40 22" stroke="#ffd2d4" strokeWidth={4} {...line} />
  </G>
);
// Zucchina: una intera, verde scuro a strisce, e una rondella chiara davanti.
const zucchini = () => (
  <G>
    <Path d="M18 30 C30 18 70 50 86 70 C90 78 82 84 74 80 C56 68 20 44 16 38 C14 34 15 32 18 30 Z" fill="#2f6b2a" {...out} />
    <Path d="M24 32 C40 38 62 56 78 72" stroke="#6fa65a" strokeWidth={3} {...line} />
    <Path d="M14 30 L8 24" stroke="#6f8f3e" strokeWidth={6} {...line} />
    <Circle cx={34} cy={70} r={20} fill="#3c7a2e" {...out} />
    <Circle cx={34} cy={70} r={15} fill="#eef3c8" />
    {[[30, 66], [38, 66], [34, 74], [28, 73], [40, 73]].map(([x, y]) => <Circle key={x + '-' + y} cx={x} cy={y} r={1.6} fill="#c3cf86" />)}
  </G>
);
// Salsiccia: due pezzi legati, rosso scuro con i puntini di grasso (diversa dal würstel liscio).
const sausage = () => (
  <G>
    <Stroke d="M16 66 Q30 44 50 48" color="#a8442e" w={22} />
    <Stroke d="M52 48 Q72 52 84 30" color="#a8442e" w={22} />
    <Path d="M48 42 L54 54" stroke={O} strokeWidth={3} {...line} />
    {[[24, 58], [32, 50], [40, 52], [60, 50], [68, 44], [76, 38], [28, 64]].map(([x, y]) => <Circle key={x + '-' + y} cx={x} cy={y} r={2.2} fill="#f2c2a8" />)}
    <Path d="M20 56 Q30 44 44 44 M58 44 Q70 44 78 32" stroke="#d07056" strokeWidth={3} {...line} />
  </G>
);
// Peperone giallo: tozzo, a lobi, col picciolo verde (il peperoncino è rosso e sottile).
const pepper = () => (
  <G>
    <Path d="M50 28 C28 22 14 36 18 58 C22 82 36 92 50 86 C64 92 78 82 82 58 C86 36 72 22 50 28 Z" fill="#f4c430" {...out} />
    <Path d="M50 32 C42 48 42 70 50 86 M34 32 C28 50 30 72 38 88 M66 32 C72 50 70 72 62 88" stroke="#d9a514" strokeWidth={3} {...line} />
    <Path d="M26 46 Q26 34 36 30" stroke="#fff0a8" strokeWidth={5} {...line} />
    <Path d="M38 30 Q50 20 62 30 Q56 34 50 32 Q44 34 38 30 Z" fill="#2f8f4e" {...out} strokeWidth={3} />
    <Stroke d="M50 26 Q50 14 58 8" color="#2f8f4e" w={6} />
  </G>
);

export const INGREDIENTS = [tomato, mozzarella, basil, mushroom, olives, chili, pineapple, garlic, anchovy, eggplant, onion, bacon, egg, fries, wurstel, friarielli, shrimp,
  tuna, artichoke, prosciutto, rucola, pistachio, mortadella, zucchini, sausage, pepper];

// ---------- speciali, ostacoli e attrezzi ----------
const pizzaTop = (cx, cy, r) => (
  <G>
    <Circle cx={cx} cy={cy} r={r} fill="#e9b56e" stroke={O} strokeWidth={3} />
    <Circle cx={cx} cy={cy} r={r * 0.78} fill="#d6402b" />
    <Circle cx={cx - r * 0.3} cy={cy - r * 0.25} r={r * 0.2} fill={CREAM} />
    <Circle cx={cx + r * 0.32} cy={cy + r * 0.1} r={r * 0.2} fill={CREAM} />
    <Circle cx={cx - r * 0.15} cy={cy + r * 0.4} r={r * 0.17} fill={CREAM} />
    <Ellipse cx={cx + r * 0.2} cy={cy - r * 0.42} rx={r * 0.18} ry={r * 0.1} fill="#2f8f4e" />
  </G>
);
const pizza = () => pizzaTop(50, 50, 42);
const pala = () => (
  <G>
    <Stroke d="M64 64 L90 90" color="#c48a52" w={9} />
    <Circle cx={42} cy={42} r={36} fill="#d9a066" {...out} />
    {pizzaTop(42, 42, 27)}
  </G>
);
const dough = () => (
  <G>
    <Path d="M12 66 C10 44 30 30 50 30 C70 30 90 44 88 66 C86 80 70 84 50 84 C30 84 14 80 12 66 Z" fill="#f3dfb5" {...out} />
    <Ellipse cx={38} cy={46} rx={13} ry={6} fill="#fff8e8" />
    <Path d="M24 70 Q50 80 76 70" stroke="#d9be8a" strokeWidth={4} {...line} />
    <Circle cx={62} cy={44} r={2.5} fill="#fff" />
    <Circle cx={70} cy={54} r={2} fill="#fff" />
  </G>
);
// Carbone: un pezzo nero lucido, con brace arancione nelle crepe.
const coal = () => (
  <G>
    <Path d="M14 62 L24 34 L46 22 L72 28 L88 50 L82 74 L56 86 L28 80 Z" fill="#2b2522" {...out} />
    <Path d="M24 34 L46 22 L72 28 L60 40 L36 42 Z" fill="#4a423d" />
    <Path d="M36 42 L44 60 L30 72 M60 40 L58 62 L72 70 M44 60 L58 62" stroke="#ff7a1a" strokeWidth={4} {...line} />
    <Circle cx={51} cy={61} r={4} fill="#ffb347" />
    <Path d="M30 30 L40 26" stroke="#8a807a" strokeWidth={3} {...line} />
  </G>
);
const knife = () => (
  <G>
    <Path d="M30 70 L76 22 Q88 12 90 24 Q84 46 44 82 Z" fill="#dfe4ea" {...out} />
    <Path d="M38 72 L82 26" stroke="#fff" strokeWidth={3} {...line} />
    <Stroke d="M14 88 L32 70" color="#7a4a22" w={11} />
    <Circle cx={20} cy={82} r={2} fill="#e8c497" />
    <Circle cx={26} cy={76} r={2} fill="#e8c497" />
  </G>
);
const fork = () => (
  <G transform="rotate(25 50 50)">
    <Path d="M36 34 L36 8 M46 34 L46 8 M56 34 L56 8 M66 34 L66 8" stroke={O} strokeWidth={10} {...line} />
    <Path d="M51 54 L51 94" stroke={O} strokeWidth={15} {...line} />
    <Path d="M32 28 Q32 58 51 58 Q70 58 70 28 Z" fill="#dfe4ea" {...out} />
    <Path d="M36 34 L36 8 M46 34 L46 8 M56 34 L56 8 M66 34 L66 8" stroke="#dfe4ea" strokeWidth={4} {...line} />
    <Path d="M51 56 L51 94" stroke="#dfe4ea" strokeWidth={8} {...line} />
  </G>
);
const log = (x, y) => (
  <G>
    <Rect x={x} y={y} width={62} height={24} rx={12} fill="#8a5a35" {...out} />
    <Path d={`M${x + 12} ${y + 9} L${x + 36} ${y + 9} M${x + 20} ${y + 16} L${x + 44} ${y + 16}`} stroke="#5e3a1f" strokeWidth={3} {...line} />
    <Ellipse cx={x + 56} cy={y + 12} rx={10} ry={12} fill="#e8c497" {...out} strokeWidth={3} />
    <Ellipse cx={x + 56} cy={y + 12} rx={4.5} ry={5.5} fill="none" stroke="#b07a45" strokeWidth={2.5} />
  </G>
);
const logs = () => <G>{log(26, 24)}{log(8, 52)}{log(32, 64)}</G>;
const coin = () => (
  <G>
    <Circle cx={50} cy={50} r={40} fill="#f4b942" {...out} />
    <Circle cx={50} cy={50} r={29} fill="none" stroke="#c98a17" strokeWidth={4} />
    <Path d="M50 30 L66 64 Q50 72 34 64 Z" fill="#c98a17" />
    <Circle cx={47} cy={52} r={3.5} fill="#f4b942" />
    <Circle cx={55} cy={60} r={3} fill="#f4b942" />
    <Path d="M24 40 A28 28 0 0 1 40 22" stroke="#ffe39a" strokeWidth={5} {...line} />
  </G>
);
const star = () => (
  <G>
    <Path d={STAR} fill="#f4b942" {...out} />
    <Path d="M36 46 L46 44 L50 32" stroke="#ffe39a" strokeWidth={4} {...line} />
  </G>
);
const starEmpty = () => <Path d={STAR} fill="rgba(59,36,23,.12)" stroke="#b89f7e" strokeWidth={SW} strokeLinejoin="round" />;
// Campanello da banco (quello che si suona quando la pizza è pronta): mini gioco durante la partita.
const bell = () => (
  <G>
    <Rect x={12} y={76} width={76} height={12} rx={5} fill="#8a5a35" {...out} />
    <Path d="M18 76 Q18 34 50 32 Q82 34 82 76 Z" fill="#f4b942" {...out} />
    <Path d="M30 64 Q30 46 46 42" stroke="#ffe39a" strokeWidth={6} {...line} />
    <Rect x={44} y={18} width={12} height={14} rx={4} fill="#c98a17" {...out} />
    <Circle cx={50} cy={14} r={7} fill="#c98a17" {...out} />
  </G>
);
const check = () => <Path d="M20 54 L40 74 L82 28" stroke={CREAM} strokeWidth={13} {...line} />;
const lock = () => (
  <G>
    <Stroke d="M34 48 L34 32 Q34 14 50 14 Q66 14 66 32 L66 48" color="#b8a48a" w={6} />
    <Rect x={20} y={44} width={60} height={46} rx={9} fill="#c98a17" {...out} />
    <Circle cx={50} cy={62} r={6} fill={O} />
    <Path d="M50 64 L50 76" stroke={O} strokeWidth={6} {...line} />
  </G>
);
const fire = () => (
  <G>
    <Path d="M50 94 C24 92 16 70 26 50 C30 62 36 64 39 60 C34 42 42 24 58 10 C58 30 72 36 78 52 C86 74 72 94 50 94 Z" fill="#ff7a2e" {...out} />
    <Path d="M50 88 C38 86 35 74 42 63 C46 70 50 70 52 64 C54 56 56 50 61 45 C65 58 69 66 65 77 C62 85 56 88 50 88 Z" fill="#f4c430" />
  </G>
);
const flour = () => (
  <G>
    <Path d="M30 28 Q50 22 70 28 L80 86 Q50 96 20 86 Z" fill="#fbf6ee" {...out} />
    <Path d="M30 28 Q38 12 50 22 Q62 12 70 28" fill="#fbf6ee" {...out} strokeWidth={3} />
    <Path d="M50 46 L50 80 M50 54 L42 48 M50 54 L58 48 M50 64 L42 58 M50 64 L58 58 M50 74 L42 68 M50 74 L58 68" stroke="#c98a17" strokeWidth={3.5} {...line} />
    <Circle cx={86} cy={30} r={6} fill="#fff" stroke="#d8cdbb" strokeWidth={2} />
    <Circle cx={14} cy={40} r={4} fill="#fff" stroke="#d8cdbb" strokeWidth={2} />
  </G>
);
const burst = () => (
  <G>
    <Path d={starPath(50, 50, 46, 24)} fill="#f4b942" {...out} />
    <Path d={starPath(50, 50, 26, 13)} fill="#d6402b" />
  </G>
);
// La mano porta la sua ombra: sul web quella delle viste è un quadrato, e la mano passa sopra tessere dello stesso colore.
const HAND = 'M42 92 C30 88 22 76 22 64 L22 52 C22 46 30 45 32 50 L33 54 L33 16 C33 9 44 9 44 16 L44 44 L44 41 C44 35 54 35 54 41 L54 46 C54 40 64 40 64 46 L64 50 C64 45 74 45 74 51 L74 72 C74 84 66 92 54 92 Z';
const hand = () => (
  <G>
    <Path d={HAND} transform="translate(4 5)" fill="#000" stroke="#000" strokeWidth={SW} strokeLinejoin="round" opacity={0.3} />
    <Path d={HAND} fill="#fff" {...out} />
  </G>
);
const calendar = () => (
  <G>
    <Rect x={14} y={20} width={72} height={68} rx={10} fill={CREAM} {...out} />
    <Path d={`M14 30 Q14 20 24 20 L76 20 Q86 20 86 30 L86 40 L14 40 Z`} fill="#d6402b" stroke={O} strokeWidth={SW} strokeLinejoin="round" />
    <Path d="M32 12 L32 26 M68 12 L68 26" stroke={O} strokeWidth={7} {...line} />
    {[[30, 54], [50, 54], [70, 54], [30, 72], [50, 72]].map(([x, y]) => <Rect key={x + '-' + y} x={x - 6} y={y - 5} width={12} height={10} rx={2} fill="#d9c29b" />)}
    <Circle cx={70} cy={72} r={8} fill="#f4b942" stroke={O} strokeWidth={2.5} />
  </G>
);
const timer = () => (
  <G>
    <Rect x={42} y={8} width={16} height={12} rx={3} fill="#d6402b" {...out} strokeWidth={3} />
    <Path d="M74 26 L82 18" stroke={O} strokeWidth={7} {...line} />
    <Circle cx={50} cy={56} r={36} fill={CREAM} {...out} />
    <Path d="M50 56 L50 32 M50 56 L66 64" stroke="#d6402b" strokeWidth={6} {...line} />
    <Circle cx={50} cy={56} r={5} fill={O} />
  </G>
);

// Pulsanti su fondo scuro: sagome color farina, senza contorno.
const pause = () => <G><Rect x={26} y={20} width={17} height={60} rx={5} fill={CREAM} /><Rect x={57} y={20} width={17} height={60} rx={5} fill={CREAM} /></G>;
const map = () => (
  <G>
    <Path d="M12 26 L36 16 L64 26 L88 16 L88 74 L64 84 L36 74 L12 84 Z" fill={CREAM} />
    <Path d="M36 16 L36 74 M64 26 L64 84" stroke="#c9b392" strokeWidth={3} />
    <Path d="M22 66 Q34 44 50 56 Q62 64 70 40" stroke="#d6402b" strokeWidth={4} strokeDasharray="6 6" {...line} />
    <Path d="M70 34 L78 42 M78 34 L70 42" stroke="#d6402b" strokeWidth={4.5} {...line} />
  </G>
);
// Ordini: due comande di carta impilate, con le righe scritte e i dentelli in fondo.
const orders = () => (
  <G>
    <Path d="M34 10 L84 10 L84 74 L78 80 L72 74 L66 80 L60 74 L54 80 L48 74 L42 80 L34 74 Z" fill="#c9b392" />
    <Path d="M16 22 L66 22 L66 86 L60 92 L54 86 L48 92 L42 86 L36 92 L30 86 L24 92 L16 86 Z" fill={CREAM} />
    <Path d="M26 38 L56 38 M26 52 L56 52 M26 66 L46 66" stroke="#d6402b" strokeWidth={6} {...line} />
  </G>
);
// Ricettario: un quaderno rosso con una pizza in copertina.
const book = () => (
  <G>
    <Path d="M20 14 L76 14 Q84 14 84 22 L84 90 L28 90 Q20 90 20 82 Z" fill="#b8321f" {...out} />
    <Path d="M20 80 Q20 74 28 74 L84 74 L84 90 L28 90 Q20 90 20 82 Z" fill={CREAM} {...out} />
    <Path d="M30 80 L78 80 M30 85 L70 85" stroke="#c9b392" strokeWidth={2.5} {...line} />
    {pizzaTop(54, 42, 18)}
  </G>
);
// Coppa dei traguardi.
const trophy = () => (
  <G>
    <Path d="M30 16 L70 16 L68 46 Q66 62 50 64 Q34 62 32 46 Z" fill="#f4b942" {...out} />
    <Path d="M30 24 Q12 24 16 38 Q20 48 33 48 M70 24 Q88 24 84 38 Q80 48 67 48" stroke={O} strokeWidth={5} {...line} />
    <Path d="M44 64 L56 64 L58 76 L42 76 Z" fill="#c98a17" {...out} />
    <Path d="M30 76 L70 76 L72 88 L28 88 Z" fill="#8a5a35" {...out} />
    <Path d="M40 24 Q38 40 46 52" stroke="#fff3c4" strokeWidth={5} {...line} />
  </G>
);
const speaker = <Path d="M14 38 L30 38 L50 20 L50 80 L30 62 L14 62 Z" fill={CREAM} strokeLinejoin="round" />;
const soundOn = () => (
  <G>{speaker}<Path d="M62 36 Q70 50 62 64 M72 26 Q86 50 72 74" stroke={CREAM} strokeWidth={7} {...line} /></G>
);
const soundOff = () => (
  <G>{speaker}<Path d="M62 38 L84 62 M84 38 L62 62" stroke="#ff7a5e" strokeWidth={8} {...line} /></G>
);
const music = () => (
  <G>
    <Path d="M38 76 L38 26 L82 16 L82 66" stroke={CREAM} strokeWidth={7} {...line} />
    <Path d="M38 26 L82 16 L82 30 L38 40 Z" fill={CREAM} />
    <Ellipse cx={28} cy={76} rx={13} ry={10} fill={CREAM} />
    <Ellipse cx={72} cy={66} rx={13} ry={10} fill={CREAM} />
  </G>
);
const vibrate = () => (
  <G>
    <Rect x={33} y={14} width={34} height={72} rx={8} fill={CREAM} />
    <Rect x={39} y={24} width={22} height={46} rx={2} fill="#5a3217" />
    <Path d="M22 34 L14 42 L22 50 L14 58 L22 66 M78 34 L86 42 L78 50 L86 58 L78 66" stroke={CREAM} strokeWidth={5} {...line} />
  </G>
);
// Ingranaggio delle impostazioni.
const gear = () => (
  <G>
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <Rect key={a} x={42} y={8} width={16} height={22} rx={4} fill={CREAM} transform={`rotate(${a} 50 50)`} />
    ))}
    <Circle cx={50} cy={50} r={30} fill={CREAM} />
    <Circle cx={50} cy={50} r={12} fill="#5a3217" />
  </G>
);

// Tessera del Forno (nata da 4 in fila): l'ingrediente nella bocca accesa del forno, con le frecce verso i bordi
// che brucerà: `dir` 'row' = destra e sinistra, 'col' = sopra e sotto. È un disegno solo, così l'ordine dei livelli è uguale ovunque.
export const Forno = memo(function Forno({ t, dir, size }) {
  const draw = INGREDIENTS[t], k = 0.72;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" pointerEvents="none">
      <Circle cx={50} cy={50} r={40} fill="#fff0cf" stroke="#ffd23f" strokeWidth={5} />
      <G transform={`translate(${50 - 50 * k} ${50 - 50 * k}) scale(${k})`}>{draw && draw()}</G>
      <G transform={dir === 'col' ? 'rotate(90 50 50)' : undefined}>
        <Path d="M17 34 L2 50 L17 66 Z M83 34 L98 50 L83 66 Z" fill="#fff" {...out} strokeWidth={5} />
      </G>
    </Svg>
  );
});

export const ICON = {
  pizza, pala, dough, coal, knife, fork, logs, coin, star, starEmpty, check, bell, lock, fire, flour, burst, hand, calendar, timer,
  pause, map, orders, book, trophy, soundOn, soundOff, music, vibrate, gear,
};
INGREDIENTS.forEach((f, i) => { ICON['ing' + i] = f; });

// Icona da sola. `name` è una chiave di ICON oppure il numero di un ingrediente.
export const Icon = memo(function Icon({ name, size = 24, style }) {
  const draw = typeof name === 'number' ? INGREDIENTS[name] : ICON[name];
  if (!draw) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={style} pointerEvents="none">
      {draw()}
    </Svg>
  );
});
