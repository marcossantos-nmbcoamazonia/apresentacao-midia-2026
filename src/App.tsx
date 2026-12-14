import { useMemo } from 'react'
import { Deck } from './deck/Deck'
import type { FonteSlide, SlideDef } from './deck/types'
import { fontesComFalha, snapshot } from './data/snapshot'
import { Capa, Distribuicao, Metodo, Tese } from './slides/Abertura'
import { PortaisNacionais, PortaisRegionais, ProgramaticaSlide } from './slides/Digital'
import { ConversaoSlide, MetaSlide, RedesSlide } from './slides/Redes'
import { DoohSlide, RadioSlide, TvSlide } from './slides/Offline'
import { AtencaoSlide, CampanhasSlide, DestaquesSlide, LacunasSlide, ResumoSlide, TrafegoSlide } from './slides/Fechamento'
import { dataCurta } from './slides/ui'

/**
 * O deck desenha o snapshot gerado por `npm run dados`. Para atualizar os
 * números, rode a extração e recarregue a página (R recarrega).
 */
export default function App() {
  const fonte: FonteSlide = {
    estado: fontesComFalha.length > 0 ? 'erro' : 'ok',
    mes: dataCurta(snapshot.dadosAte),
    buscadoEm: Date.parse(snapshot.geradoEm),
    aba: fontesComFalha.length > 0 ? `fontes do dashboard (${fontesComFalha.length} sem resposta)` : 'fontes do dashboard',
  }

  const slides = useMemo<SlideDef[]>(() => {
    const def = (id: string, titulo: string, Componente: () => React.ReactNode): SlideDef => ({ id, titulo, fonte, render: () => <Componente /> })
    return [
      def('capa', 'Capa', Capa),
      def('tese', 'A pergunta', Tese),
      def('metodo', 'Como lemos', Metodo),
      def('distribuicao', 'Onde foi o investimento', Distribuicao),
      def('portais-nacionais', 'Portais nacionais', PortaisNacionais),
      def('portais-regionais', 'Portais regionais', PortaisRegionais),
      def('programatica', 'Programática e áudio', ProgramaticaSlide),
      def('redes', 'Redes contra 2025', RedesSlide),
      def('meta', 'Meta por tipo de compra', MetaSlide),
      def('conversao', 'Leads e custo por lead', ConversaoSlide),
      def('tv', 'TV', TvSlide),
      def('radio', 'Rádio', RadioSlide),
      def('dooh', 'DOOH e OOH', DoohSlide),
      def('trafego', 'Tráfego pago', TrafegoSlide),
      def('campanhas', 'Campanhas', CampanhasSlide),
      def('destaques', 'O que deu certo', DestaquesSlide),
      def('atencao', 'O que deixou a desejar', AtencaoSlide),
      def('lacunas', 'Limites e próximos passos', LacunasSlide),
      def('resumo', 'Em resumo', ResumoSlide),
    ]
    // o snapshot é estático: a lista não muda durante a sessão
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <Deck slides={slides} tituloDocumento={`Midias contratadas ${snapshot.ano} - Banco da Amazonia`} status={fonte} aoRecarregar={() => location.reload()} />
}
