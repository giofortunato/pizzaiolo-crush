// Numero + parola al singolare o al plurale: qty(1, 'gettone', 'gettoni') → "1 gettone".
export const qty = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// ---------- accordi con il nome della pizza ----------
// I nomi sono femminili ("una Diavola", "un’Ortolana"), tranne quelli con `m: true` in data.js ("un Calzone").
export const una = (lvl) => (lvl.m ? `un ${lvl.pizza}` : /^[aeiou]/i.test(lvl.pizza) ? `un’${lvl.pizza}` : `una ${lvl.pizza}`);
export const laSua = (lvl) => `${lvl.m ? 'il suo' : 'la sua'} ${lvl.pizza}`;
export const servita = (lvl) => `${lvl.pizza} ${lvl.m ? 'servito' : 'servita'}`;

// Il cliente a metà frase: "per il dottor Rossi" (in data.js l'articolo è maiuscolo, perché di solito apre la frase).
export const midName = (who) => who.replace(/^(Il|Lo|La) /, (a) => a.toLowerCase());
