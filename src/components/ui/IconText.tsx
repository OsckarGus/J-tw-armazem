import { SYMBOL_ICON } from '../../render/icons';
import { Icon } from './Icon';

/** Texto com símbolos trocados por ícones: nem todo aparelho tem a fonte de uma estrela. */
export function IconText({ children }: { children: string }) {
  if (![...children].some((c) => SYMBOL_ICON[c])) return <>{children}</>;
  return (
    <>
      {children.split(/([★→])/).map((part, i) => (SYMBOL_ICON[part] ? <Icon key={i} name={SYMBOL_ICON[part]} size={10} className="mx-px align-baseline" /> : part))}
    </>
  );
}

/** "4" e uma estrela: a raridade dentro de uma frase. */
export const StarCount = ({ n }: { n: number | string }) => <IconText>{`${n}★`}</IconText>;
