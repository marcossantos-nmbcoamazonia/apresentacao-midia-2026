import { useMemo } from 'react'
import { Deck } from './deck/Deck'
import type { FonteSlide, SlideDef } from './deck/types'
import { fontesComFalha, snapshot, type MeioId } from './data/snapshot'
import { Capa, Execucao, InvestimentoMeios, Numeros, ResultadosGerais } from './slides/Abertura'
import { DivisorMeios, DivisorVeiculos, paginas } from './slides/Sintese'
import { MeioSlide } from './slides/Meios'
import { ParVeiculos, paresDeVeiculos } from './slides/Veiculos'
import { Obrigado, Observacao } from './slides/Fechamento'
import { dataCurta } from './slides/ui'
import { ContextoSlide, ProvedorTextos } from './textos/Textos'

/**
 * Estrutura enxuta, no formato do deck de 2025: o ano em números, execução,
 * investimento por meio, resultados gerais, positivos e alertas, um slide por
 * meio e dois veículos por slide. O deck desenha o snapshot gerado por
 * `npm run dados`; os textos são editáveis com o botão direito.
 */
export default function App() {
  const fonte: FonteSlide = {
    estado: fontesComFalha.length > 0 ? 'erro' : 'ok',
    mes: dataCurta(snapshot.dadosAte),
    buscadoEm: Date.parse(snapshot.geradoEm),
    aba: fontesComFalha.length > 0 ? `fontes do dashboard (${fontesComFalha.length} sem resposta)` : 'fontes do dashboard',
  }

  const slides = useMemo<SlideDef[]>(() => {
    const def = (id: string, titulo: string, Componente: () => React.ReactNode): SlideDef => ({
      id,
      titulo,
      fonte,
      render: () => (
        <ContextoSlide.Provider value={titulo}>
          <Componente />
        </ContextoSlide.Provider>
      ),
    })
    const positivos = paginas('positivos').map((P, i, a) => def(`positivos-${i + 1}`, a.length > 1 ? `Resultados positivos (${i + 1}/${a.length})` : 'Resultados positivos', P))
    const alertas = paginas('alertas').map((P, i, a) => def(`alertas-${i + 1}`, a.length > 1 ? `Alertas (${i + 1}/${a.length})` : 'Alertas', P))
    const meios = snapshot.meios.map((m) => def(`meio-${m.id}`, m.rotulo, () => <MeioSlide id={m.id as MeioId} />))
    const veiculos = paresDeVeiculos().map((p, i) => def(`veiculos-${i + 1}`, p.titulo, () => <ParVeiculos ids={p.ids} />))
    return [
      def('capa', 'Capa', Capa),
      def('numeros', `${snapshot.ano} em números`, Numeros),
      def('execucao', 'Execução por ação', Execucao),
      def('investimentos', 'Investimento por meio', InvestimentoMeios),
      def('resultados', 'Resultados gerais', ResultadosGerais),
      ...positivos,
      ...alertas,
      def('divisor-meios', 'Por meio', DivisorMeios),
      ...meios,
      def('divisor-veiculos', 'Por veículo', DivisorVeiculos),
      ...veiculos,
      def('observacao', 'Observação', Observacao),
      def('obrigado', 'Obrigado', Obrigado),
    ]
    // o snapshot é estático: a lista não muda durante a sessão
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <ProvedorTextos>
      <Deck slides={slides} tituloDocumento={`Midias contratadas ${snapshot.ano} - Banco da Amazonia`} status={fonte} aoRecarregar={() => location.reload()} />
    </ProvedorTextos>
  )
}
