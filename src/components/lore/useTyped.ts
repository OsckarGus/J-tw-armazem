import { useEffect, useState } from 'react';

/** Efeito de digitação: revela `text` aos poucos. `skip` mostra tudo de uma vez. */
export function useTyped(text: string, speed = 2, enabled = true) {
  const [n, setN] = useState(enabled ? 0 : text.length);
  useEffect(() => {
    if (!enabled) return setN(text.length);
    setN(0);
    const id = setInterval(() => setN((v) => (v >= text.length ? (clearInterval(id), v) : v + speed)), 18);
    return () => clearInterval(id);
  }, [text, speed, enabled]);
  return { shown: text.slice(0, n), done: n >= text.length, finish: () => setN(text.length) };
}
