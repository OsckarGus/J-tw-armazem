import type { Hero } from '../../types';
import { panicText } from '../../game/panic';
import { Icon } from '../ui/Icon';
import { StarCount } from '../ui/IconText';

/** Notificação oficial do Pânico, uma linha por herói. */
export function PanicLines({ heroes }: { heroes: Hero[] }) {
  return (
    <ul className="space-y-0.5">
      {heroes.map((h) => {
        const [before, after] = panicText(h, '|').split('|');
        return <li key={h.id}><Icon name="warn" size={11} /> {before}<StarCount n={h.rarity} />{after}</li>;
      })}
    </ul>
  );
}
