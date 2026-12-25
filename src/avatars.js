import { memo } from 'react';
import Svg, { G, Path, Circle, Ellipse, Rect } from 'react-native-svg';
import { Icon } from './icons';

// Ritratti disegnati dei clienti (al posto delle emoji). Ogni cliente è una ricetta:
// pelle, capelli, barba, cappello e qualche dettaglio. `face` in data.js è la chiave qui sotto.
const O = '#3b2417';
const out = { stroke: O, strokeWidth: 3, strokeLinejoin: 'round' };
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };

export const PEOPLE = {
  marco: { skin: '#f1c7a0', hair: '#5a3a22', style: 'short', shirt: '#2f8f4e' },
  giulia: { skin: '#f3cfae', hair: '#3a2418', style: 'long', shirt: '#d6402b', earrings: true },
  salvo: { skin: '#d9a47a', hair: '#1e1410', style: 'short', beard: 'full', shirt: '#24577d' },
  kevin: { skin: '#f6d2b6', hair: '#e3b04b', style: 'short', hat: 'cowboy', shirt: '#c94d3a', freckles: true },
  pina: { skin: '#f0c9a8', hair: '#d8d4cf', style: 'bun', glasses: true, shirt: '#8e5aa8', pearls: true, old: true },
  luca: { skin: '#e9b98f', hair: '#4a3020', style: 'short', hat: 'beanie', beard: 'stubble', shirt: '#6b7d8f' },
  ciro: { skin: '#d8a074', hair: '#1e1410', style: 'slick', mustache: true, hat: 'fedora', shirt: '#2b2b2b', collar: true },
  rosa: { skin: '#f0c4a0', hair: '#f2f0ea', style: 'curly', earrings: true, shirt: '#d6402b', old: true },
  bruno: { skin: '#e2ac80', hair: '#9a9a92', style: 'short', beard: 'long', hat: 'hunter', shirt: '#7a4a22' },
  tommy: { skin: '#f6d2b6', hair: '#a0522d', style: 'short', hat: 'cap', shirt: '#f4b942', freckles: true, kid: true },
  fabrizio: { skin: '#e8b48a', hair: '#1e1410', style: 'slick', shirt: '#1d1d1d', collar: true, bowtie: true },
  peppe: { skin: '#c98b5e', hair: '#2a1a10', style: 'short', hat: 'hardhat', beard: 'stubble', shirt: '#f08a24' },
  marina: { skin: '#f3cfae', hair: '#1f8a8a', style: 'long', shirt: '#2a9db0', starfish: true },
  maresciallo: { skin: '#e2ac80', hair: '#2a1a10', style: 'short', mustache: true, hat: 'police', shirt: '#1d2433' },
  gennaro: { skin: '#efc39c', hair: '#f2f0ea', style: 'bald', mustache: true, hat: 'coppola', shirt: '#8a5a35', old: true },
  // secondo giro di ordini (16-30)
  carla: { skin: '#f3cfae', hair: '#c9822f', style: 'long', shirt: '#e06a9a', earrings: true },
  gianni: { skin: '#d9a47a', hair: '#9a9a92', style: 'short', beard: 'full', hat: 'beanieRed', shirt: '#24577d' },
  vale: { skin: '#c98b5e', hair: '#2a1a10', style: 'curly', shirt: '#6fa65a', earrings: true },
  rossi: { skin: '#f1c7a0', hair: '#8a7a6a', style: 'bald', glasses: true, collar: true, shirt: '#dfe7ee' },
  tonino: { skin: '#d8a074', hair: '#1e1410', style: 'short', mustache: true, beard: 'stubble', shirt: '#d6402b' },
  angela: { skin: '#f3d2b4', hair: '#1d1d1d', style: 'none', hat: 'veil', glasses: true, shirt: '#1d1d1d', old: true },
  matteo: { skin: '#f1c7a0', hair: '#6b4a2a', style: 'slick', glasses: true, collar: true, shirt: '#24577d' },
  toto: { skin: '#e2ac80', hair: '#c8c4bc', style: 'short', mustache: true, shirt: '#4a6a8a', old: true },
  ettore: { skin: '#d9a47a', hair: '#5a3a22', style: 'short', beard: 'full', hat: 'bandana', shirt: '#3a5a2a' },
  anna: { skin: '#f6d2b6', hair: '#e3b04b', style: 'long', shirt: '#fffdf7', pearls: true, flower: true },
  rocco: { skin: '#c98b5e', hair: '#1e1410', style: 'curly', beard: 'full', shirt: '#8a1c1c' },
  lucia: { skin: '#f3cfae', hair: '#b5502a', style: 'bun', shirt: '#f4b942', freckles: true, flower: true },
  capitano: { skin: '#e2ac80', hair: '#f2f0ea', style: 'short', beard: 'full', hat: 'captain', shirt: '#1d2433', old: true },
  maestro: { skin: '#efc39c', hair: '#9a9a92', style: 'bald', mustache: true, collar: true, bowtie: true, shirt: '#8a1c1c', old: true },
  chef: { skin: '#e8b48a', hair: '#1e1410', style: 'short', mustache: true, hat: 'chef', collar: true, shirt: '#fffdf7' },
};

// Un tono più scuro della pelle, per collo e naso.
function shade(hex, k = 0.82) {
  const n = parseInt(hex.slice(1), 16);
  const c = (s) => Math.round(((n >> s) & 255) * k).toString(16).padStart(2, '0');
  return `#${c(16)}${c(8)}${c(0)}`;
}

function hairBack(p) {
  if (p.style === 'long') return <Path d="M23 46 C20 16 80 16 77 46 L82 86 C70 92 30 92 18 86 Z" fill={p.hair} {...out} />;
  if (p.style === 'bun') return <Circle cx={50} cy={16} r={11} fill={p.hair} {...out} />;
  if (p.style === 'curly') {
    return <G>{[[24, 52], [76, 52], [22, 38], [78, 38]].map(([x, y]) => <Circle key={x + '-' + y} cx={x} cy={y} r={9} fill={p.hair} {...out} />)}</G>;
  }
  return null;
}

function hairFront(p) {
  switch (p.style) {
    case 'short': return <Path d="M27 44 C25 22 40 15 52 17 C66 17 77 28 73 44 C68 33 60 29 52 31 C42 29 32 35 27 44 Z" fill={p.hair} {...out} />;
    case 'slick': return <G><Path d="M27 42 C27 18 73 18 73 42 C70 28 44 24 27 42 Z" fill={p.hair} {...out} /><Path d="M40 24 Q52 26 64 34" stroke="#55453a" strokeWidth={2} {...line} /></G>;
    case 'long': return <Path d="M27 48 C25 20 75 20 73 48 C66 32 52 34 46 28 C40 34 32 40 27 48 Z" fill={p.hair} {...out} />;
    case 'bun': return <Path d="M27 42 C27 22 73 22 73 42 C64 30 36 30 27 42 Z" fill={p.hair} {...out} />;
    case 'curly': return <G>{[[30, 30], [42, 22], [56, 21], [68, 28], [36, 38], [64, 37], [50, 30]].map(([x, y]) => <Circle key={x + '-' + y} cx={x} cy={y} r={9} fill={p.hair} {...out} />)}</G>;
    case 'bald': return <G><Path d="M27 50 C24 40 27 34 32 40 Z" fill={p.hair} {...out} /><Path d="M73 50 C76 40 73 34 68 40 Z" fill={p.hair} {...out} /></G>;
    default: return null;
  }
}

function hat(p) {
  switch (p.hat) {
    case 'cowboy': return (
      <G>
        <Path d="M30 34 L34 10 Q50 4 66 10 L70 34 Z" fill="#b07a45" {...out} />
        <Path d="M32 26 Q50 30 68 26 L69 32 Q50 36 31 32 Z" fill="#5a3217" />
        <Path d="M8 32 Q50 48 92 32 Q84 26 72 32 Q50 38 28 32 Q16 26 8 32 Z" fill="#c48a52" {...out} />
      </G>
    );
    case 'hardhat': return (
      <G>
        <Path d="M24 36 C24 12 76 12 76 36 Z" fill="#f4c430" {...out} />
        <Path d="M50 14 L50 36" stroke="#d9a514" strokeWidth={5} {...line} />
        <Rect x={17} y={33} width={66} height={8} rx={4} fill="#f4c430" {...out} />
      </G>
    );
    case 'cap': return (
      <G>
        <Path d="M26 38 C26 14 74 14 74 38 Z" fill="#d6402b" {...out} />
        <Circle cx={50} cy={15} r={3} fill="#962817" />
        <Path d="M22 38 Q50 50 78 38 Q50 44 22 38 Z" fill="#962817" {...out} />
      </G>
    );
    case 'police': return (
      <G>
        <Path d="M24 36 L20 16 Q50 2 80 16 L76 36 Z" fill="#1d2433" {...out} />
        <Rect x={23} y={28} width={54} height={6} fill="#d6402b" />
        <Circle cx={50} cy={18} r={6} fill="#f4b942" stroke={O} strokeWidth={2} />
        <Path d="M24 36 Q50 46 76 36 L76 40 Q50 50 24 40 Z" fill="#111" {...out} />
      </G>
    );
    case 'coppola': return (
      <G>
        <Path d="M24 38 C20 20 40 12 56 14 C72 16 82 26 78 38 Q50 32 24 38 Z" fill="#6b5a48" {...out} />
        <Path d="M24 38 Q50 32 78 38 Q76 44 70 42 Q50 38 30 42 Q24 44 24 38 Z" fill="#57493a" {...out} />
        <Path d="M36 22 Q50 18 66 22" stroke="#8a7864" strokeWidth={2} {...line} />
      </G>
    );
    case 'hunter': return (
      <G>
        <Path d="M78 22 Q92 10 90 2 Q80 10 74 22 Z" fill="#d6402b" {...out} strokeWidth={2} />
        <Path d="M30 16 Q50 4 70 16 L78 34 Q50 26 22 34 Z" fill="#3e6b35" {...out} />
        <Path d="M24 32 Q50 24 76 32 L77 36 Q50 29 23 36 Z" fill="#5a3217" />
      </G>
    );
    case 'beanie': return (
      <G>
        <Circle cx={50} cy={9} r={7} fill="#f4b942" {...out} />
        <Path d="M26 38 C26 10 74 10 74 38 Z" fill="#2f6f9f" {...out} />
        <Rect x={23} y={30} width={54} height={11} rx={5} fill="#24577d" {...out} />
      </G>
    );
    case 'beanieRed': return (
      <G>
        <Path d="M26 38 C26 10 74 10 74 38 Z" fill="#c43b2a" {...out} />
        <Rect x={23} y={30} width={54} height={11} rx={5} fill="#962817" {...out} />
      </G>
    );
    case 'bandana': return (
      <G>
        <Path d="M25 38 C24 14 76 14 75 38 Q50 30 25 38 Z" fill="#d6402b" {...out} />
        {[[38, 24], [52, 20], [64, 27], [44, 32]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={2.2} fill="#fff" />)}
        <Path d="M74 34 L86 30 L82 42 Z" fill="#d6402b" {...out} strokeWidth={2} />
      </G>
    );
    case 'veil': return (
      <G>
        <Path d="M20 92 C14 60 18 22 50 18 C82 22 86 60 80 92 L70 92 C72 62 70 40 50 38 C30 40 28 62 30 92 Z" fill="#1d1d1d" {...out} />
        <Path d="M27 40 Q50 30 73 40 L73 46 Q50 36 27 46 Z" fill="#fff" {...out} strokeWidth={2} />
      </G>
    );
    case 'captain': return (
      <G>
        <Path d="M22 34 Q24 14 50 12 Q76 14 78 34 Z" fill="#fff" {...out} />
        <Rect x={24} y={28} width={52} height={8} fill="#1d2433" />
        <Path d="M42 22 L50 16 L58 22 L50 26 Z" fill="#f4b942" stroke={O} strokeWidth={1.5} />
        <Path d="M24 36 Q50 46 76 36 L76 40 Q50 50 24 40 Z" fill="#111" {...out} />
      </G>
    );
    case 'chef': return (
      <G>
        <Circle cx={36} cy={16} r={12} fill="#fff" {...out} />
        <Circle cx={64} cy={16} r={12} fill="#fff" {...out} />
        <Circle cx={50} cy={10} r={13} fill="#fff" {...out} />
        <Rect x={28} y={16} width={44} height={22} fill="#fff" {...out} />
        <Path d="M30 30 L70 30" stroke="#dde4ee" strokeWidth={3} {...line} />
      </G>
    );
    case 'fedora': return (
      <G>
        <Path d="M30 32 L34 12 Q42 8 50 13 Q58 8 66 12 L70 32 Z" fill="#2b2b2b" {...out} />
        <Path d="M31 26 Q50 29 69 26 L70 31 Q50 34 30 31 Z" fill="#8a1c1c" />
        <Path d="M12 34 Q50 46 88 34 Q80 30 70 32 Q50 36 30 32 Q20 30 12 34 Z" fill="#3a3a3a" {...out} />
      </G>
    );
    default: return null;
  }
}

// Espressioni: `brow` sopracciglia, `mouth` bocca (`tache` è la versione sotto i baffi), `open` bocca aperta,
// `eyes` 'smile' (strizzati dalle risate), 'wide' (sgranati), 'half' (palpebre a mezz'asta) o 'shut' (chiusi).
const CALM = { brow: 'M35 40 Q41 36 46 39 M54 39 Q59 36 65 40', mouth: 'M42 60 Q50 68 58 60', tache: 'M44 63 Q50 67 56 63', blush: 0.45 };
const MOODS = {
  blink: { ...CALM, eyes: 'shut' }, // un attimo solo, ogni tanto (vedi Face in App.js)
  happy: { eyes: 'smile', brow: 'M34 37 Q40 32 46 36 M54 36 Q60 32 66 37', mouth: 'M39 58 Q50 62 61 58 Q60 73 50 73 Q40 73 39 58 Z', tache: 'M41 62 Q50 65 59 62 Q58 74 50 74 Q42 74 41 62 Z', open: true, blush: 0.75 },
  wow: { eyes: 'wide', brow: 'M34 35 Q40 30 46 34 M54 34 Q60 30 66 35', mouth: 'M50 58 C57 58 57 72 50 72 C43 72 43 58 50 58 Z', tache: 'M50 61 C56 61 56 73 50 73 C44 73 44 61 50 61 Z', open: true, blush: 0.45 },
  worried: { brow: 'M34 41 Q39 37 46 35 M54 35 Q61 37 66 41', mouth: 'M41 65 Q45.5 60 50 63.5 Q54.5 67 59 62.5', tache: 'M43 67 Q46.5 63 50 65.5 Q53.5 68 57 64.5', sweat: true },
  bored: { eyes: 'half', brow: 'M35 39 L46 39.5 M54 36 L65 34', mouth: 'M43 65 L58 62', tache: 'M44 66 L57 64' },
  angry: { brow: 'M34 37 L46 42 M66 37 L54 42', mouth: 'M42 66 Q50 60 58 66', tache: 'M42 66 Q50 60 58 66' },
};

function Eyes({ look, p, y }) {
  const r = look === 'wide' ? 2.8 : p.kid ? 3.8 : 3.2;
  if (look === 'smile') return <Path d={`M36 ${y + 2} Q41 ${y - 5} 46 ${y + 2} M54 ${y + 2} Q59 ${y - 5} 64 ${y + 2}`} stroke={O} strokeWidth={3} {...line} />;
  if (look === 'shut') return <Path d={`M37 ${y} Q41 ${y + 3} 45 ${y} M55 ${y} Q59 ${y + 3} 63 ${y}`} stroke={O} strokeWidth={2.6} {...line} />;
  return [41, 59].map((x) => (
    <G key={x}>
      {look === 'wide' && <Circle cx={x} cy={y} r={6.2} fill="#fff" stroke={O} strokeWidth={2} />}
      <Circle cx={x} cy={y} r={r} fill={O} />
      {!look && <Circle cx={x + 1} cy={y - 1} r={1} fill="#fff" />}
      {look === 'half' && <Path d={`M${x - 5} ${y - 0.5} A5 5 0 0 1 ${x + 5} ${y - 0.5} Z`} fill={shade(p.skin, 0.9)} stroke={O} strokeWidth={2.2} strokeLinejoin="round" />}
    </G>
  ));
}

function Person({ p, mood }) {
  const skinD = shade(p.skin), look = MOODS[mood] || CALM, angry = mood === 'angry';
  const ey = p.kid ? 49 : 47, lips = p.mustache ? look.tache : look.mouth;
  return (
    <G>
      {hairBack(p)}
      <Path d="M12 100 C14 78 32 72 50 72 C68 72 86 78 88 100 Z" fill={p.shirt} {...out} />
      {p.collar && <Path d="M40 72 L50 88 L60 72 Z" fill="#fff" {...out} strokeWidth={2} />}
      {p.bowtie && <Path d="M40 74 L50 79 L40 84 Z M60 74 L50 79 L60 84 Z" fill="#111" />}
      {p.pearls && [34, 42, 50, 58, 66].map((x, i) => <Circle key={x} cx={x} cy={76 + (i === 2 ? 4 : i % 4 ? 3 : 0)} r={3} fill="#fff" stroke="#c9b8a8" strokeWidth={1} />)}
      <Rect x={42} y={60} width={16} height={16} fill={skinD} />
      <Circle cx={27} cy={50} r={6} fill={p.skin} {...out} strokeWidth={2.5} />
      <Circle cx={73} cy={50} r={6} fill={p.skin} {...out} strokeWidth={2.5} />
      <Ellipse cx={50} cy={47} rx={p.kid ? 24 : 23} ry={p.kid ? 25 : 26} fill={p.skin} {...out} />
      {p.style === 'bald' && <Path d="M38 26 Q46 22 54 24" stroke="#fff" strokeWidth={3} {...line} opacity={0.6} />}
      {p.beard === 'stubble' && <Path d="M28 50 C30 70 40 73 50 73 C60 73 70 70 72 50 C66 62 58 64 50 64 C42 64 34 62 28 50 Z" fill={p.hair} opacity={0.28} />}
      {p.beard === 'full' && <Path d="M27 48 C28 72 40 80 50 80 C60 80 72 72 73 48 C68 62 60 63 50 63 C40 63 32 62 27 48 Z" fill={p.hair} {...out} />}
      {p.beard === 'long' && <Path d="M27 48 C26 74 40 94 50 96 C60 94 74 74 73 48 C68 62 60 63 50 63 C40 63 32 62 27 48 Z" fill={p.hair} {...out} />}
      {hairFront(p)}
      {/* occhi e sopracciglia */}
      <Eyes look={look.eyes} p={p} y={ey} />
      <Path d={look.brow} stroke={angry ? O : p.style === 'bald' || p.old ? '#9a8f86' : p.hair} strokeWidth={angry ? 3.5 : 3} {...line} />
      {p.glasses && <G><Circle cx={41} cy={ey} r={7.5} fill="rgba(255,255,255,.25)" stroke={O} strokeWidth={2.5} /><Circle cx={59} cy={ey} r={7.5} fill="rgba(255,255,255,.25)" stroke={O} strokeWidth={2.5} /><Path d="M48.5 47 L51.5 47" stroke={O} strokeWidth={2.5} /></G>}
      <Path d="M50 49 Q54 55 49 56" stroke={skinD} strokeWidth={2.5} {...line} />
      {look.blush && <G><Circle cx={35} cy={56} r={4.5} fill="#f29a8a" opacity={look.blush} /><Circle cx={65} cy={56} r={4.5} fill="#f29a8a" opacity={look.blush} /></G>}
      {p.freckles && <G>{[[34, 54], [37, 57], [40, 54], [60, 54], [63, 57], [66, 54]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={1.1} fill="#b06a3c" />)}</G>}
      {p.old && <Path d="M33 52 Q35 54 37 53 M63 53 Q65 54 67 52" stroke={skinD} strokeWidth={1.8} {...line} />}
      {p.mustache && <Path d="M38 60 Q44 54 50 57 Q56 54 62 60 Q56 62 50 59 Q44 62 38 60 Z" fill={p.hair} {...out} strokeWidth={1.8} />}
      <Path d={lips} stroke={O} strokeWidth={3} {...line} {...(look.open && { fill: '#a5311f' })} />
      {p.earrings && <G><Circle cx={27} cy={59} r={3} fill="#f4b942" {...out} strokeWidth={1.5} /><Circle cx={73} cy={59} r={3} fill="#f4b942" {...out} strokeWidth={1.5} /></G>}
      {p.flower && <G><Circle cx={72} cy={24} r={5} fill="#f29a8a" {...out} strokeWidth={1.5} /><Circle cx={64} cy={20} r={5} fill="#f29a8a" {...out} strokeWidth={1.5} /><Circle cx={66} cy={29} r={5} fill="#f29a8a" {...out} strokeWidth={1.5} /><Circle cx={68} cy={24} r={3} fill="#f4b942" /></G>}
      {p.starfish && <Path d="M70 20 L73 27 L80 27 L74 31 L77 38 L70 34 L63 38 L66 31 L60 27 L67 27 Z" fill="#ff8a5b" {...out} strokeWidth={1.8} />}
      {hat(p)}
      {look.sweat && <Path d="M79 40 C84 47 86 50 86 53.5 A6.5 6.5 0 0 1 73 53.5 C73 50 75 47 79 40 Z" fill="#8fd3f4" {...out} strokeWidth={2.2} />}
    </G>
  );
}

// Ritratto del cliente `id`, con l'espressione `mood` (vedi MOODS); se `id` non è un cliente (es. 'timer' per l'ora di punta) disegna l'icona.
export const Avatar = memo(function Avatar({ id, size = 48, mood, style }) {
  const p = PEOPLE[id];
  if (!p) return <Icon name={id} size={size * 0.8} style={style} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={style} pointerEvents="none">
      <Person p={p} mood={mood} />
    </Svg>
  );
});
