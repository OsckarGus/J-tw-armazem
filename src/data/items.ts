import type { IconName } from '../components/ui/Icon';

export type ItemId =
  | 'pedra_promocao' | 'livro_habilidade' | 'pocao' | 'racao' | 'pergaminho'
  | 'minerio_ferro' | 'minerio_cristal' | 'elixir_sanidade' | 'banquete' | 'minerio_mitico' | 'pedra_alma' | 'madeira' | NewItemId;
/** Chegaram na V9.0: não existem no inventário de saves antigos. */
export type NewItemId = 'elixir_maior' | 'tonico_reparo';
export type ItemCategory = 'promocao' | 'habilidade' | 'consumivel' | 'forja';

/** Pilha do inventário (não confundir com `EquipItem`, a peça forjada de um herói). */
export interface ItemDef {
  id: ItemId;
  name: string;
  category: ItemCategory;
  desc: string;
  uses: string;
  sources: string;
  icon: IconName;
  color: string;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  pedra_promocao: {
    id: 'pedra_promocao', name: 'Pedra de Promoção', category: 'promocao', icon: 'stone', color: '#fcd34d',
    desc: 'Pedra morna que guarda a luz de uma estrela.',
    uses: 'Câmara de Promoção: sobe o herói para a próxima estrela.',
    sources: 'Câmara da Ascensão, chefes da Torre, operações longas e o mês fechado com 85% de Disciplina.',
  },
  livro_habilidade: {
    id: 'livro_habilidade', name: 'Livro de Habilidade', category: 'habilidade', icon: 'book', color: '#7dd3fc',
    desc: 'Anotações de um mago que passou por aqui antes.',
    uses: 'Ler na ficha do herói: +40 de estudo, +2 INT e +30 XP.',
    sources: 'Qualquer vitória na Torre e a Câmara da Ascensão, a partir do nível IV.',
  },
  racao: {
    id: 'racao', name: 'Ração', category: 'consumivel', icon: 'ration', color: '#bef264',
    desc: 'Pão duro, carne seca e ervas do Lobby.',
    uses: 'Refeições melhores no Restaurante e alimentar um herói pela ficha.',
    sources: 'Despensa Abandonada e qualquer vitória na Torre.',
  },
  pocao: {
    id: 'pocao', name: 'Poção de Cura', category: 'consumivel', icon: 'potion', color: '#f87171',
    desc: 'Frasco vermelho que fecha feridas em segundos.',
    uses: 'Presente para um herói ferido na Transmissão ao Vivo das Operações.',
    sources: 'Masmorra Despensa Abandonada.',
  },
  pergaminho: {
    id: 'pergaminho', name: 'Pergaminho de Proteção', category: 'consumivel', icon: 'scroll2', color: '#93c5fd',
    desc: 'Runas que se abrem num escudo azul.',
    uses: 'Presente que protege o grupo por 1 hora nas Operações.',
    sources: 'Masmorra Despensa Abandonada, a partir do nível III.',
  },
  elixir_sanidade: {
    id: 'elixir_sanidade', name: 'Elixir de Sanidade', category: 'consumivel', icon: 'flask', color: '#c4b5fd',
    desc: 'Líquido violeta que silencia as vozes por um tempo.',
    uses: '+35 de Sanidade, pela ficha do herói ou como presente numa Operação.',
    sources: 'Barco Mercador e Laboratório de Magia.',
  },
  elixir_maior: {
    id: 'elixir_maior', name: 'Elixir Maior de Sanidade', category: 'consumivel', icon: 'flask', color: '#f0abfc',
    desc: 'O mesmo violeta, três destilações depois. Brilha no escuro.',
    uses: '+60 de Sanidade, pela ficha do herói.',
    sources: 'Laboratório de Magia, com Proficiência de Ofício Nv.3.',
  },
  tonico_reparo: {
    id: 'tonico_reparo', name: 'Tônico de Reparo', category: 'forja', icon: 'potion', color: '#fdba74',
    desc: 'Resina quente que entra nas trincas e vira metal.',
    uses: 'Devolve 50% da durabilidade de uma peça, pela ficha do herói.',
    sources: 'Laboratório de Magia, com Proficiência de Ofício Nv.5.',
  },
  banquete: {
    id: 'banquete', name: 'Banquete', category: 'consumivel', icon: 'ration', color: '#fb923c',
    desc: 'Mesa farta, assados e canecas cheias. Ninguém come sozinho.',
    uses: 'Servir pelo Restaurante: +30 de saciedade e sanidade para todos no Lobby.',
    sources: 'Restaurante, com 4 Rações e o minigame de ritmo.',
  },
  minerio_ferro: {
    id: 'minerio_ferro', name: 'Minério de Ferro', category: 'forja', icon: 'ore', color: '#cbd5e1',
    desc: 'Pedra pesada com veios escuros de metal.',
    uses: 'Forjar e aprimorar itens.',
    sources: 'Minas de Minério, vitórias na Torre, operações e cada missão real concluída.',
  },
  madeira: {
    id: 'madeira', name: 'Madeira', category: 'forja', icon: 'wood', color: '#d6a46a',
    desc: 'Toras secas ao sol. Ainda cheiram a mata.',
    uses: 'Arcos, lanças e escudos da Marcenaria.',
    sources: 'Marcenaria, quando não há encomenda, e Barco Mercador.',
  },
  minerio_cristal: {
    id: 'minerio_cristal', name: 'Minério de Cristal', category: 'forja', icon: 'ore', color: '#67e8f9',
    desc: 'Cristal Pálido das minas. Não encoste na pele.',
    uses: 'Forjar peças mágicas e aprimorar itens.',
    sources: 'Minas de Minério, vitórias na Torre a partir do Andar 6 e operações.',
  },
  minerio_mitico: {
    id: 'minerio_mitico', name: 'Minério Mítico', category: 'forja', icon: 'ore', color: '#f0abfc',
    desc: 'Muda de cor conforme quem olha. Vibra como se respirasse.',
    uses: 'Forja: com três golpes perfeitos, cria uma arma Mítica que você batiza.',
    sources: 'Portal Vermelho, nas Masmorras de nível III ou maior, o Barco Mercador na Patente S e as Apostas vencidas contra chefes.',
  },
  pedra_alma: {
    id: 'pedra_alma', name: 'Pedra de Alma', category: 'promocao', icon: 'soul', color: '#a5b4fc',
    desc: 'Um brilho azul preso no vidro. Às vezes parece dizer um nome.',
    uses: 'Câmara de Síntese: 6 viram 1 Pedra de Promoção, e 10 devolvem uma memória a um herói de 5 estrelas ou mais.',
    sources: 'Decompor heróis na Câmara de Síntese, Apostas dos Administradores vencidas e a História Pessoal.',
  },
};

/** Ordem de exibição, já agrupada por categoria. */
export const ITEM_ORDER: ItemId[] = ['pedra_promocao', 'livro_habilidade', 'racao', 'pocao', 'pergaminho', 'elixir_sanidade', 'elixir_maior', 'banquete', 'tonico_reparo', 'madeira', 'minerio_ferro', 'minerio_cristal', 'minerio_mitico', 'pedra_alma'];

export const CATEGORY_NAME: Record<ItemCategory, string> = {
  promocao: 'Promoção', habilidade: 'Habilidade', consumivel: 'Consumíveis', forja: 'Forja',
};
