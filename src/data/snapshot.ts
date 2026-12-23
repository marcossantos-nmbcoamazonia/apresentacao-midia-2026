/**
 * Tipos do snapshot gerado por `npm run dados` (scripts/extrair-dados.mjs).
 *
 * O deck não lê planilha em tempo real: os templates do AdServer passam de
 * 50 MB e a API 00px exige proxy. A extração junta tudo uma vez, calcula, e o
 * deck só desenha. Toda regra de cálculo está no script, não aqui.
 */
import bruto from './snapshot.json'

/** `comprovado`: jornal com comprovante de veiculação conferido (sem tiragem, não há custo a comparar). */
export type Status = 'destaque' | 'regular' | 'atencao' | 'sem-medicao' | 'pendente' | 'em-veiculacao' | 'comprovado'

/** Selo de custo-benefício do veículo (as chaves são internas; o rótulo do selo é editável). */
export type Recomendacao = 'continuar' | 'avaliar' | 'nao-recomendado' | 'solicitar-metricas' | 'aguardando-dados' | 'em-veiculacao' | 'entrega-comprovada'

export type MeioId = 'internet' | 'exterior' | 'tv' | 'impressos' | 'radio'

/** Número de um cartão; `tipo` decide a formatação. */
export interface Kpi {
  rotulo: string
  valor: number | null
  tipo: 'qtd' | 'brl' | 'pct' | 'pct2'
}

export interface CampanhaBase {
  chave: string
  nome: string
  investimento: number
  agencias: string[]
  meios: MeioId[]
  rubrica: string
  inicio: string | null
  fim: string | null
  pis: number
  emVeiculacao: boolean
}

export interface Financeiro {
  fonte: string
  erro: string | null
  /** AÇÕES MÍDIA do controle (valor 94%) */
  aprovado: number
  /** PIs de 2026 na base consolidada, sem o saldo de 2025 (valor desembolso) */
  investido: number
  saldo: number
  executadoControle: number
  emConstrucaoControle: number
  emVeiculacao: number
  campanhasEmVeiculacao: { nome: string; investimento: number; fim: string | null }[]
  projetos: number
  projetosOnline: number
  projetosOffline: number
  pis: number
  veiculos: number
  porAgencia: { agencia: string; aprovado: number; investido: number; saldo: number }[]
  porRubrica: { rubrica: string; investimento: number }[]
  saldoPorAcao: { acao: string; agencia: string; aprovado: number; executado: number; saldo: number }[]
  saldo2025: { campanha: string; investimento: number }[]
  saldo2025Total: number
  campanhas: CampanhaBase[]
}

/** Uma barra de gráfico. `valor` na unidade do gráfico; em 'variacao', de −1 (pior) a 1 (melhor). */
export interface LinhaGrafico {
  rotulo: string
  valor: number
  /** texto no fim da barra; sem ele, o valor formatado */
  texto?: string
  /** complemento do rótulo, em letra menor */
  detalhe?: string
  /** bom/ruim = cor de status; neutro = o veículo sem status; fraco = contexto (pares) */
  tom: 'bom' | 'ruim' | 'neutro' | 'fraco'
  /** a barra do próprio veículo, entre os pares */
  proprio?: boolean
}

export interface Grafico {
  titulo: string
  /** barras a partir do zero, ou variação em torno do zero (pior ← → melhor) */
  tipo: 'barras' | 'variacao'
  unidade: 'brl' | 'qtd' | 'pct'
  linhas: LinhaGrafico[]
  /** linha tracejada de referência (mediana, benchmark) */
  referencia?: { rotulo: string; valor: number } | null
  nota?: string
}

/** Sinal da avaliação em forma de dado (o texto da leitura sai dos mesmos números). */
export interface Sinal {
  lado: 'pos' | 'neg' | 'neutro'
  kpi: string
  rotulo?: string
  valor: number | null
  referencia: number | null
  curto: string
}

export interface Veiculo {
  id: string
  chave: string
  nome: string
  meio: MeioId
  meioRotulo: string
  investimento: number
  /** parte da PI com entrega medida em alguma fonte */
  investimentoMedido: number
  /** investimentoMedido ÷ (investimento − em veiculação) */
  cobertura: number
  emVeiculacao: number
  campanhas: { nome: string; investimento: number; emVeiculacao: boolean }[]
  agencias: string[]
  periodo: { inicio: string | null; fim: string | null }
  fonte: 'AdServer' | 'Plataforma' | 'Plano de mídia' | 'Comprovante' | 'Relatório do veículo' | null
  /** parte da entrega veio do relatório do veículo (scripts/relatorio-veiculos.mjs) */
  comRelatorio?: boolean
  kpis: Kpi[]
  status: Status
  grave: boolean
  motivos: string[]
  texto: string
  /** a mesma leitura sem siglas, começando por "*Ou seja,*" */
  ouSeja: string | null
  /** principal ponto de atenção, sem sigla (só com status atenção) */
  ponto: string | null
  recomendacao: Recomendacao
  /** cartão próprio na seção "Por veículo" */
  noDeck: boolean
  sinais: Sinal[]
  grafico: Grafico | null
  /** só em atenção: o ponto principal e o que pedir na renovação */
  /**
   * O que os planos de mídia do Fim de Ano (Escala e Cálix) ainda preveem para o
   * veículo, a partir da data dos dados. Só nos veículos com ponto de atenção ou
   * sem medição. `cobre`: entrega abaixo do contratado que o previsto compensa.
   */
  previsto: Previsto | null
  /** entrega abaixo do contratado que o plano do Fim de Ano cobre (deixou de ser ponto de atenção) */
  compensacoes?: Compensacao[]
  /** parte da PI que só o plano mostra estar no ar (fora da campanha em veiculação) */
  emVeiculacaoPlano: number
  /** campanha da base que o plano mostra estar no ar */
  campanhaPeloPlano: string | null
}

export interface Compensacao {
  unidade: string
  faltam: number
  previsto: number
  contratado: number
  entregue: number
  quaseNada?: boolean
}

export interface Previsto {
  /** frase do cartão: período, quantidade e valor, e o que cobre */
  texto: string
  /** versão curta para a tabela do meio */
  curto: string
  fim: string
  valor: number
  cobre: Compensacao[]
}

export interface Meio {
  id: MeioId
  rotulo: string
  investimento: number
  participacao: number
  veiculos: number
  campanhas: number
  medido: number
  cobertura: number
  emVeiculacao: number
  entrega: Kpi[]
  contagem: { destaque: number; regular: number; atencao: number; semMedicao: number; pendente: number; emVeiculacao: number }
  /**
   * ponto: o principal ponto de atenção, em linguagem simples (só nos veículos em atenção);
   * previsto: o que o plano do Fim de Ano ainda prevê, na versão curta.
   */
  principais: { id: string; nome: string; investimento: number; status: Status | null; ponto: string | null; previsto: string | null }[]
  outros: number
  /** quando sobra um veículo só fora da lista */
  outroUnico: { nome: string; investimento: number } | null
  /** investimento por campanha */
  grafico: Grafico
  texto: string
}

export interface ItemDestaque {
  id: string
  titulo: string
  texto: string
  /** a mesma leitura sem siglas, começando por "*Ou seja,*" */
  ouSeja?: string | null
  valor: number | null
  grafico?: Grafico | null
}

export interface Contrato {
  tipo: 'CPM' | 'CPV' | 'CPC' | 'DIARIA' | string
  contratado: number | null
  entregue: number | null
  pacing: number | null
}

export interface Portal {
  chave: string
  nome: string
  categoria: 'nacional' | 'regional' | 'outros'
  campanhas: string[]
  periodo: { inicio: string; fim: string }
  investimento: number
  investimentoOrigem: string
  impressoes: number
  cliques: number
  ctr: number | null
  va: number | null
  cpm: number | null
  contratos: Contrato[]
  pacing: number | null
  sessoes: number
  custoSessao: number | null
  ano2025: { ctr: number | null; va: number | null; impressoes: number } | null
  status: Status
  motivos: string[]
  observacao?: string
}

export interface GrupoPortais {
  benchmark: { ctr: number; va: number; impressoes2025: number }
  medianaCpm: number | null
  kpis: {
    veiculos: number
    investimento: number
    impressoes: number
    cliques: number
    ctr: number | null
    va: number | null
    cpm: number | null
    sessoes: number
    destaques: number
    atencao: number
  }
  linhas: Portal[]
}

export interface Programatica {
  chave: string
  nome: string
  campanha: string
  formato: string
  investimento: number
  investimentoOrigem: string
  pendente: boolean
  semMedicao: boolean
  impressoes: number
  cliques: number
  ctr: number | null
  va: number | null
  vtr: number | null
  contratos: Contrato[]
  pacing: number | null
  custo: { rotulo: string; valor: number | null } | null
  sessoes: number | null
  custoSessao: number | null
  observacao?: string
  status: Status
  motivos: string[]
}

export interface KpisRede {
  investimento: number
  impressoes: number
  cliques: number
  views: number
  completos: number
  engajamentos: number
  cpm: number | null
  ctr: number | null
  cpc: number | null
  vtr: number | null
  cpv: number | null
  cpe: number | null
}

export interface Leitura {
  kpi: string
  rotulo: string
  v2025: number
  v2026: number
  delta: number
  sentido: 'melhor' | 'pior' | 'igual'
}

export interface Plataforma {
  plataforma: string
  k2025: KpisRede | null
  k2026: KpisRede
  tipos: { tipo: string; k2026: KpisRede; k2025: KpisRede | null; leituras: Leitura[] }[]
  comparavel: number
  indice: number | null
  veredito: 'melhorou' | 'piorou' | 'misto' | 'estavel' | 'sem-base'
  ressalva: string | null
}

export interface LinhaOffline {
  campanha: string
  familia: 'tv' | 'radio' | 'dooh'
  meio: string
  veiculo: string
  pracas: string[]
  quantidade: number
  unidade: 'insercoes' | 'impactos' | 'faces' | 'periodos'
  investimento: number
  execucao: number
  total: number
  custoUnitario: number | null
  status?: string
  motivo?: string
}

export interface Campanha {
  nome: string
  agencia: string
  periodo: { inicio: string; fim: string } | null
  investimentoDigital: number
  investimentoOffline?: number
  investimentoPlano?: number
  impressoesRedes: number
  impressoesAdServer?: number | null
  views?: number
  completos?: number
  vtr?: number | null
  cpm?: number | null
  ctr?: number | null
  leads: number | null
  cpl: number | null
  meios: string[]
}

export interface ItemSintese {
  meio: string
  nome: string
  motivo: string
  investimento: number
}

export interface Snapshot {
  geradoEm: string
  ano: number
  dadosAte: string
  fontes: { nome: string; estado: 'ok' | 'cache' | 'erro'; detalhe: string }[]
  avisos: string[]
  lacunas: { tema: string; texto: string }[]
  financeiro: Financeiro
  resultados: { id: string; rotulo: string; valor: number; nota: string }[]
  positivos: ItemDestaque[]
  alertas: ItemDestaque[]
  meios: Meio[]
  veiculos: Veiculo[]
  investimento: {
    total: number
    executado: number
    aprovadoMidiaweb: number
    emConstrucao: number
    acoes: number
    canceladas: number
    porAgencia: { agencia: string; valor: number }[]
    porVerba: { verba: string; valor: number }[]
    linhas: { acao: string; meios: string; situacao: string; valor: number; executado: number; agencia: string; verba: string }[]
    distribuicao: { meio: string; valor: number; base: string }[]
    avaliado: number
  }
  benchmark: Record<'nacional' | 'regional' | 'programatica', { impressoes: number; ctr: number | null; va: number | null; vtr: number | null }>
  portais: { nacional: GrupoPortais; regional: GrupoPortais; outros: Portal[] }
  programatica: Programatica[]
  redes: {
    plataformas: Plataforma[]
    semInvestimento2026: { plataforma: string; investimento2025: number }[]
    campanhas2026: (KpisRede & { campanha: string; plataforma: string })[]
  }
  conversao: {
    campanhas: { campanha: string; investimentoDigital: number; leads: number; cpl: number | null; regra: string }[]
    plataformas: { plataforma: string; custo: number; leads: number; cpl: number | null; cliques: number; cpc: number | null; porCampanha: { campanha: string; custo: number; leads: number; cpl: number | null }[] }[]
    rd: { capitalDeGiro: number; custeio: number }
  }
  offline: {
    tv: { insercoes: number; investimento: number; porCampanha: { campanha: string; insercoes: number; investimento: number }[]; linhas: LinhaOffline[] }
    radio: { emissoras: number; insercoes: number; investimento: number; medianaInsercao: number | null; faixa: { min: number; max: number }; maiores: LinhaOffline[]; acimaDaFaixa: LinhaOffline[]; linhas: LinhaOffline[] }
    dooh: { investimento: number; medianaImpactos: number | null; medianaInsercao: number | null; impactos: number; insercoes: number; linhas: LinhaOffline[] }
  }
  trafego: {
    sessoes: number
    visualizacoes: number
    novosUsuarios: number
    sessoesEngajadas: number
    taxaEngajamento: number | null
    duracaoMedia: number | null
    conversoes: number
    sessoesPagas: number
    participacaoPaga: number | null
    porOrigem: { grupo: string; sessoes: number }[]
    porCanal: { canal: string; sessoes: number; investimento: number | null; custoSessao: number | null; principais: { nome: string; sessoes: number }[] }[]
    custoPorSessaoVeiculos: { nome: string; sessoes: number; investimento: number; custoSessao: number }[]
  }
  campanhas: Campanha[]
  sintese: { destaques: ItemSintese[]; atencao: ItemSintese[] }
}

export const snapshot = bruto as unknown as Snapshot

/** Fontes que não responderam na extração (o deck avisa no slide de lacunas). */
export const fontesComFalha = snapshot.fontes.filter((f) => f.estado === 'erro')
