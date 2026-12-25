// Pezzi composti: segni nell'angolo, oggetti che brillano, scoppio di una fila, vapore.
(() => {
  const INK = '#38180f';
  // Segni: un disegno piccolo nell'angolo in basso a destra, tutti con lo stesso tratto. L'ingrediente sotto resta intero.
  // `k` = grandezza, (right, bottom) = dove finisce il disegno nella sua griglia 100×100, da appoggiare all'angolo.
  const mark = (art, k, right, bottom) => `<g transform="translate(${98 - right * k} ${98 - bottom * k}) scale(${k})">${art}</g>`;
  // Pala e Bomba: un po' più grandi di un ingrediente e con un alone dorato che le stacca dal legno. `cell` è la misura di
  // una casella; l'immagine è più larga (1.44, come SHINE in src/Board.js) perché l'alone esce dai bordi.
  const shine = async (art, cell) => {
    const px = Math.round(cell * 1.44), w = Math.round(cell * 1.14), at = (px - w) / 2, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    c.width = c.height = px;
    const im = await window.Shading.image(art, w);
    g.shadowColor = 'rgba(255,190,20,1)'; g.shadowBlur = cell * 0.19; for (let i = 0; i < 4; i++) g.drawImage(im, at, at);
    g.shadowColor = 'rgba(60,25,5,.55)'; g.shadowBlur = cell * 0.055; g.shadowOffsetY = cell * 0.017; g.drawImage(im, at, at);
    return c;
  };
  // Scoppio da fumetto quando una fila sparisce: raggi e briciole attorno al vuoto.
  const pop = () => Array.from({ length: 10 }, (_, i) => { const a = i * 36 + (i % 2 ? 5 : -3), long = i % 2; return long
    ? `<path transform="rotate(${a} 50 50)" d="M50 4 Q58.5 18 50 34 Q41.5 18 50 4 Z" fill="#fff8e0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
    : `<circle transform="rotate(${a} 50 50)" cx="50" cy="19" r="5.6" fill="#ffc53a" stroke="${INK}" stroke-width="3"/>`; }).join('');
  const steam = () => `<defs><filter id="b" x="-60%" y="-20%" width="220%" height="140%"><feGaussianBlur stdDeviation="2.6"/></filter></defs><g filter="url(#b)" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="8"><path d="M28 92 C16 74 40 62 28 42 C22 32 28 20 32 12" opacity=".62"/><path d="M52 92 C40 70 64 58 52 36 C46 24 52 14 56 6" opacity=".8"/><path d="M75 92 C64 76 86 64 75 46 C69 36 75 26 78 18" opacity=".62"/></g>`;
  window.Pieces = { mark, shine, pop, steam };
})();
