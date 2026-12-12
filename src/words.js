// Numero + parola al singolare o al plurale: qty(1, 'gettone', 'gettoni') → "1 gettone".
export const qty = (n, one, many) => `${n} ${n === 1 ? one : many}`;
