import { snapshot } from '../data/snapshot'
import { Assinatura, Eyebrow, Folhagem, LARGURA_UTIL, MARGEM, Nota, Palco } from './editorial'
import { brl, Cabecalho, dataCurta, pct, Selo, TEXTO_FRACO } from './ui'

const s = snapshot
const destaques = s.sintese.destaques.length
const atencoes = s.sintese.atencao.length

export function Capa() {
  return (
    <Palco foto="/assets/retrato-1.jpg" alt="Mulher amazônida em luz de fim de tarde, olhando para cima" posicao="62% 26%" veu="esquerda">
      <Folhagem lado="direita" largura={760} opacidade={0.9} />
      <img
        src="/assets/logo-basa-claro.png"
        alt="Banco da Amazônia"
        style={{ position: 'absolute', left: MARGEM, top: 62, width: 300, height: 52, objectFit: 'contain' }}
      />
      <div style={{ position: 'absolute', left: MARGEM, top: 214, width: 700 }}>
        <Eyebrow>Núcleo de Mídia · Resultados {s.ano}</Eyebrow>
        <h1 style={{ margin: '22px 0 0', fontSize: 92, lineHeight: 0.96, fontWeight: 300, letterSpacing: '-0.04em', color: 'var(--areia)' }}>
          Mídias contratadas
          <br />
          <span style={{ color: 'var(--lima)', fontWeight: 400 }}>em {s.ano}</span>
        </h1>
        <div style={{ width: 96, height: 3, background: 'var(--verde-neon)', margin: '34px 0 24px' }} />
        <p style={{ margin: 0, fontSize: 26, fontWeight: 300, color: 'rgb(245 240 226 / 80%)' }}>
          Performance por meio e por veículo
        </p>
        <p style={{ margin: '10px 0 0', fontSize: 18, fontWeight: 400, color: 'rgb(245 240 226 / 58%)' }}>
          Janeiro a dezembro · dados até {dataCurta(s.dadosAte)}
        </p>
      </div>
      <p style={{ position: 'absolute', left: MARGEM, bottom: 56, margin: 0, fontSize: 14, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgb(245 240 226 / 52%)' }}>
        Documento interno
      </p>
    </Palco>
  )
}

export function Tese() {
  const ancoras = [
    { rotulo: 'Aprovado em mídia', valor: brl(s.investimento.total), detalhe: `${brl(s.investimento.executado)} executados` },
    { rotulo: 'Com entrega avaliada', valor: brl(s.investimento.avaliado), detalhe: `${pct(s.investimento.avaliado / s.investimento.total, 0)} do aprovado, em 7 meios` },
    { rotulo: 'Leitura dos veículos', valor: `${destaques} destaques`, detalhe: `e ${atencoes} pontos de atenção` },
  ]
  return (
    <Palco foto="/assets/produtores.jpg" alt="Produtores rurais trabalhando a lavoura ao entardecer" posicao="center 38%" veu="moldura">
      <Folhagem lado="esquerda" largura={620} opacidade={0.75} />
      <div style={{ position: 'absolute', left: MARGEM, top: 92, width: 1000 }}>
        <Eyebrow>A pergunta</Eyebrow>
        <p style={{ margin: '24px 0 0', fontSize: 62, lineHeight: 1.08, fontWeight: 300, letterSpacing: '-0.03em', color: 'var(--areia)' }}>
          Cada veículo contratado em {s.ano} <span style={{ color: 'var(--lima)', fontWeight: 400 }}>devolveu o que custou?</span>
        </p>
        <p style={{ margin: '22px 0 0', fontSize: 20, fontWeight: 300, color: 'rgb(245 240 226 / 72%)', maxWidth: 860, lineHeight: 1.4 }}>
          Reunimos o que o dashboard mede (AdServer, redes, GA4, RD Station e os planos de cada campanha) e
          comparamos cada veículo com os outros do mesmo grupo e com os números de 2025.
        </p>
      </div>
      <div style={{ position: 'absolute', left: MARGEM, right: MARGEM, bottom: 70, display: 'flex' }}>
        {ancoras.map((a, i) => (
          <div key={a.rotulo} style={{ flex: 1, paddingLeft: i === 0 ? 0 : 36, borderLeft: i === 0 ? undefined : '1px solid rgb(245 240 226 / 18%)' }}>
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--verde-neon)', marginBottom: 10 }}>{a.rotulo}</div>
            <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: '-0.02em', color: 'var(--lima)' }}>{a.valor}</div>
            <div style={{ fontSize: 16, fontWeight: 300, color: 'rgb(245 240 226 / 70%)', marginTop: 4 }}>{a.detalhe}</div>
          </div>
        ))}
      </div>
    </Palco>
  )
}

const METODO = [
  {
    meio: 'Portais e programática',
    como: 'Comparamos viewability e CTR com o AdServer de 2025, o CPM efetivo com a mediana do grupo e a entrega com o que foi contratado.',
  },
  {
    meio: 'Redes sociais',
    como: 'Meta, Google e LinkedIn em 2026 comparados com 2025 na base consolidada, sempre dentro do mesmo tipo de compra (CPM com CPM, CPC com CPC).',
  },
  {
    meio: 'Conversão',
    como: 'Leads e custo por lead de Capital de Giro, Etapa 2 e Custeio, contados como nas páginas do dashboard (plataformas e RD Station).',
  },
  {
    meio: 'TV, rádio e DOOH',
    como: 'Conferimos a execução e o custo por inserção de cada plano. No DOOH vendido por impacto, calculamos o custo por mil impactos. TV e rádio não têm dados de audiência nas fontes.',
  },
  {
    meio: 'Tráfego',
    como: 'Sessões de mídia paga no GA4 do site, por canal e por veículo, e o custo por sessão quando sabemos quanto foi investido.',
  },
]

const REGRAS: { status: 'destaque' | 'regular' | 'atencao' | 'sem-medicao' | 'pendente'; texto: string }[] = [
  { status: 'destaque', texto: 'Pelo menos dois sinais positivos e nenhum negativo. Conta como positivo CPM abaixo da mediana, viewability ou CTR acima do benchmark e metade ou mais dos vídeos vistos até o fim.' },
  { status: 'regular', texto: 'Resultado dentro do normal para o grupo, ou com sinais para os dois lados.' },
  { status: 'atencao', texto: 'Entregou menos de 90% do contratado, teve CPM acima de 3× a mediana ou somou dois sinais negativos (CPM acima de 2× a mediana, viewability abaixo de 60% do benchmark ou CTR abaixo da metade dele).' },
  { status: 'sem-medicao', texto: 'Houve investimento, mas as fontes do dashboard não trazem relatório de entrega.' },
  { status: 'pendente', texto: 'A fonte estava fora do ar quando os dados foram extraídos (AdServer 00px).' },
]

export function Metodo() {
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-1.jpg">
      <Cabecalho secao="Método" titulo="Como avaliamos cada meio" />
      <div style={{ position: 'absolute', left: MARGEM, top: 160, width: 600 }}>
        {METODO.map((m, i) => (
          <div key={m.meio} style={{ padding: '13px 0', borderTop: i === 0 ? undefined : '1px solid rgb(245 240 226 / 12%)' }}>
            <div style={{ fontSize: 17, fontWeight: 600, color: 'var(--lima)' }}>{m.meio}</div>
            <div style={{ fontSize: 14.5, lineHeight: 1.42, color: 'rgb(245 240 226 / 78%)', marginTop: 4 }}>{m.como}</div>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 740, top: 160, width: 1280 - 740 - MARGEM }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--verde-neon)', marginBottom: 12 }}>
          Leitura por veículo
        </div>
        {REGRAS.map((r) => (
          <div key={r.status} style={{ display: 'grid', gridTemplateColumns: '118px 1fr', gap: 14, alignItems: 'start', padding: '10px 0', borderTop: '1px solid rgb(245 240 226 / 12%)' }}>
            <div><Selo status={r.status} /></div>
            <div style={{ fontSize: 13.5, lineHeight: 1.42, color: 'rgb(245 240 226 / 76%)' }}>{r.texto}</div>
          </div>
        ))}
        <Nota style={{ marginTop: 14 }}>
          Benchmarks de 2025, tirados do AdServer: nos portais nacionais, viewability de {pct(s.benchmark.nacional.va, 0)} e CTR de {pct(s.benchmark.nacional.ctr, 2)};
          nos regionais, {pct(s.benchmark.regional.va, 0)} e {pct(s.benchmark.regional.ctr, 2)}; na programática, {pct(s.benchmark.programatica.va, 0)} e {pct(s.benchmark.programatica.ctr, 2)}.
        </Nota>
      </div>
      <Assinatura periodo={String(s.ano)} secao="Mídias contratadas" />
    </Palco>
  )
}

export function Distribuicao() {
  const linhas = [...s.investimento.distribuicao].sort((a, b) => b.valor - a.valor)
  const resto = Math.max(s.investimento.total - s.investimento.avaliado, 0)
  const max = Math.max(...linhas.map((l) => l.valor), resto)
  const largBarra = 560
  const linha = (rotulo: string, valor: number, detalhe: string, cor: string, tracejado = false) => (
    <div key={rotulo} style={{ display: 'grid', gridTemplateColumns: '300px 1fr 150px', alignItems: 'center', columnGap: 22, height: 50, borderTop: '1px solid rgb(245 240 226 / 12%)' }}>
      <div>
        <div style={{ fontSize: 17, fontWeight: 500, color: 'var(--areia)' }}>{rotulo}</div>
        <div style={{ fontSize: 11.5, color: TEXTO_FRACO, marginTop: 2 }}>{detalhe}</div>
      </div>
      <div style={{ width: largBarra }} aria-hidden="true">
        <div style={{ height: 12, width: `${(valor / max) * 100}%`, minWidth: 3, borderRadius: 2, background: tracejado ? 'transparent' : cor, border: tracejado ? `1px dashed ${cor}` : undefined }} />
      </div>
      <div style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
        <span style={{ fontSize: 21, fontWeight: 600, color: tracejado ? 'rgb(245 240 226 / 70%)' : 'var(--lima)' }}>{brl(valor)}</span>
        <span style={{ fontSize: 12, color: TEXTO_FRACO, marginLeft: 8 }}>{pct(valor / s.investimento.total, 0)}</span>
      </div>
    </div>
  )
  return (
    <Palco veu="nenhum" textura="/assets/mosaico-3.jpg">
      <Cabecalho
        secao="Distribuição por meio"
        titulo={
          <>
            {brl(s.investimento.avaliado)} dos {brl(s.investimento.total)} aprovados têm entrega que dá para medir
          </>
        }
        largura={1060}
      />
      <div style={{ position: 'absolute', left: MARGEM, top: 172, width: LARGURA_UTIL }}>
        {linhas.map((l) => linha(l.meio, l.valor, l.base, 'var(--lima)'))}
        {linha('Sem medição de entrega', resto, 'Fim de Ano (Manifesto), patrocínios, projetos multimeio, Google AON', 'rgb(245 240 226 / 55%)', true)}
      </div>
      <Nota style={{ position: 'absolute', left: MARGEM, top: 588, width: LARGURA_UTIL }}>
        O aprovado vem da aba AÇÕES MÍDIA do controle de investimentos (coluna VALOR 94%). Cada meio soma os veículos avaliados nos próximos slides,
        pela base indicada abaixo do nome. A soma pode não bater com o controle, porque planos e plataformas não fecham no mesmo dia. Por agência:{' '}
        {s.investimento.porAgencia.map((a) => `${a.agencia} ${brl(a.valor)}`).join(' · ')}.
      </Nota>
      <Assinatura periodo={String(s.ano)} secao="Mídias contratadas" />
    </Palco>
  )
}
