import { memo } from 'react';
import { PixelRatio } from 'react-native';
import Svg, { G, Path, Circle, Ellipse, Rect } from 'react-native-svg';
import { big, small } from './art';
import Sprite from './Sprite';

// Le icone del gioco: niente emoji, così sono uguali su iPhone, Android e web.
// Ingredienti, ostacoli e oggetti sono immagini: i disegni stanno in scripts/art/drawings e `npm run art` li prepara.
// Le sagome dei pulsanti (pausa, suoni, impostazioni) restano SVG, in una griglia 100×100.

// Ingredienti nell'ordine di T in data.js: le tessere e gli ordini li chiamano per numero.
export const INGREDIENTS = ['tomato', 'mozzarella', 'basil', 'mushroom', 'olives', 'chili', 'pineapple', 'garlic', 'anchovy', 'eggplant', 'onion', 'bacon', 'egg', 'fries', 'wurstel', 'friarielli', 'shrimp',
  'tuna', 'artichoke', 'prosciutto', 'rucola', 'pistachio', 'mortadella', 'zucchini', 'sausage', 'pepper'];

// L'immagine giusta per la misura richiesta: rimpicciolire troppo quella grande la sgrana. `name` è un nome o il numero di un ingrediente.
export const drawing = (name, size) => {
  const key = typeof name === 'number' ? INGREDIENTS[name] : name;
  return (size * PixelRatio.get() > 100 ? big : small)[key];
};

const O = '#3b2417', CREAM = '#fff4e0';
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };

const check = () => <Path d="M20 54 L40 74 L82 28" stroke={CREAM} strokeWidth={13} {...line} />;
// La mano porta la sua ombra: sul web quella delle viste è un quadrato, e la mano passa sopra tessere dello stesso colore.
const HAND = 'M42 92 C30 88 22 76 22 64 L22 52 C22 46 30 45 32 50 L33 54 L33 16 C33 9 44 9 44 16 L44 44 L44 41 C44 35 54 35 54 41 L54 46 C54 40 64 40 64 46 L64 50 C64 45 74 45 74 51 L74 72 C74 84 66 92 54 92 Z';
const hand = () => (
  <G>
    <Path d={HAND} transform="translate(4 5)" fill="#000" stroke="#000" strokeWidth={4} strokeLinejoin="round" opacity={0.3} />
    <Path d={HAND} fill="#fff" stroke={O} strokeWidth={4} strokeLinejoin="round" />
  </G>
);
const pause = () => <G><Rect x={26} y={20} width={17} height={60} rx={5} fill={CREAM} /><Rect x={57} y={20} width={17} height={60} rx={5} fill={CREAM} /></G>;
// Ordini: due comande di carta impilate, con le righe scritte e i dentelli in fondo.
const orders = () => (
  <G>
    <Path d="M34 10 L84 10 L84 74 L78 80 L72 74 L66 80 L60 74 L54 80 L48 74 L42 80 L34 74 Z" fill="#c9b392" />
    <Path d="M16 22 L66 22 L66 86 L60 92 L54 86 L48 92 L42 86 L36 92 L30 86 L24 92 L16 86 Z" fill={CREAM} />
    <Path d="M26 38 L56 38 M26 52 L56 52 M26 66 L46 66" stroke="#d6402b" strokeWidth={6} {...line} />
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
const gear = () => (
  <G>
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <Rect key={a} x={42} y={8} width={16} height={22} rx={4} fill={CREAM} transform={`rotate(${a} 50 50)`} />
    ))}
    <Circle cx={50} cy={50} r={30} fill={CREAM} />
    <Circle cx={50} cy={50} r={12} fill="#5a3217" />
  </G>
);
const GLYPH = { check, hand, pause, orders, soundOn, soundOff, music, vibrate, gear };

// Icona da sola: <Icon name="star" size={24} />, <Icon name={3} /> per l'ingrediente numero 3.
export const Icon = memo(function Icon({ name, size = 24, style }) {
  const source = drawing(name, size), glyph = GLYPH[name];
  if (source) return <Sprite source={source} w={size} style={style} />;
  if (!glyph) return null;
  return <Svg width={size} height={size} viewBox="0 0 100 100" style={style} pointerEvents="none">{glyph()}</Svg>;
});
