# Mídias contratadas em 2026 | Banco da Amazônia

Deck web (19 slides) que avalia, por meio e por veículo, se cada mídia contratada
em 2026 entregou o que custou. Usa só fontes que o dashboard do Núcleo de Mídia
já lê: planilhas, AdServer, GA4 e RD Station.

A casca (navegação, PDF, grade de slides, identidade visual) veio da
apresentação COPAC.

## Rodando

```bash
npm install
npm run dev          # http://localhost:5173
```

| Comando | O que faz |
|---|---|
| `npm run dados` | busca todas as fontes, recalcula e grava `src/data/snapshot.json` |
| `npm run dados:cache` | o mesmo, sem rede: usa só o cache em `scripts/.cache` |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção em `dist/` |
| `npm run preview` | serve o build |
| `npm run fontes` | baixa a Inter Tight para `public/fonts` |

No deck: setas ou clique navegam; **O** abre a grade; **P** exporta PDF;
**F** entra em tela cheia; **R** recarrega.

## Por que um snapshot

O deck não lê planilha ao vivo. Os templates do AdServer passam de 50 MB e a
API 00px exige um proxy, então `scripts/extrair-dados.mjs` faz tudo uma vez:

1. busca;
2. guarda cada fonte em `scripts/.cache`;
3. calcula;
4. grava o JSON.

O deck só desenha o JSON. Se uma fonte falhar, a extração usa o último cache e
avisa. Se não houver cache, a fonte entra como lacuna no slide "Limites desta
leitura" e a pílula de status fica vermelha.

**Para atualizar os números:** rode `npm run dados` e recarregue o deck.

Ao fim, a extração imprime uma conferência contra valores conhecidos do
dashboard: off-line do Custeio, plano da Etapa 2, sessões GA4 e totais de
portais. Leia-a antes de apresentar.

## Fontes

Todas vêm pelo `nmbcoamazonia-api` ou pelas APIs que o dashboard já usa. Os
IDs estão em `scripts/fontes.mjs`.

| Fonte | Para quê |
|---|---|
| Controle de investimentos (AÇÕES MÍDIA, RESUMO, PROJETOS) | aprovado, executado, investimento dos portais |
| Base · Consolidado / Plano / AdServer 2025 | redes 2025×2026, benchmark de portais |
| GA4 (origem/mídia, consolidado, eventos) | sessões pagas e custo por sessão |
| Capital de Giro, Etapa 2, Custeio, Círio | consolidado de redes, leads, plano e off-line |
| AdServer templates 274, 279, 310, 315, 342, 343 | entrega de portais e programática |
| AdServer GraphQL 00px (7240, 7239, 7268) | GO ON e regionais da Etapa 2; IDEAL e Zoox no Círio |
| RD Station (LPs de Capital de Giro e Custeio) | conversões das landing pages |

As credenciais do GraphQL são lidas do código do dashboard
(`../dashboard/src/pages/Campanhas/adserverGraphql.ts`), não copiadas. Os
contratos de portais vêm de `../dashboard/src/data/adserverContratos.ts`.

A extração **não** lê a aba de formulários de leads, que tem dados pessoais. O
deck usa só contagens.

## Regras de leitura

### Portais e programática

A comparação é contra o próprio grupo e contra o AdServer de 2025.

**Sinais negativos**
- entrega abaixo de 90% do contratado;
- CPM efetivo acima de 2× a mediana do grupo;
- viewability abaixo de 60% do benchmark;
- CTR abaixo da metade do benchmark;
- conclusão de vídeo abaixo da metade do benchmark;
- CPC efetivo acima de 1,25× o contratado.

**Sinais positivos**
- CPM no máximo igual à mediana;
- viewability ou CTR no benchmark ou acima;
- conclusão de vídeo de pelo menos 50%.

**Status**
- **Atenção**: entrega abaixo de 90%, CPM acima de 3× a mediana, menos de
  1.000 impressões, ou dois ou mais sinais negativos.
- **Destaque**: dois ou mais sinais positivos e nenhum negativo.
- **No esperado**: o resto.

**Exceções**
- CTR não conta para áudio nem para compra por CPC.
- Sem CPM abaixo de 10 mil impressões.
- Spotify não mede conclusão de vídeo.

**Benchmark 2025** (aba AdServer da base)

| Grupo | Viewability | CTR |
|---|---|---|
| Nacionais | 79,6% | 0,16% |
| Regionais | 20,5% | 0,144% |
| Programática | 82,3% | 0,141% |

Programática também tem conclusão de vídeo de 27,8%.

**Investimento dos portais:** planilha de projetos (Cálix) somada às propostas
"Internet" da Escala. Propostas da Cálix só entram quando não há projeto, para
não contar duas vezes.

### Redes sociais

2026 contra 2025, sempre no **mesmo tipo de compra** (CPM com CPM, CPC com CPC).

- O score de cada tipo pesa 60% o KPI de custo e 40% o de resposta.
- O índice da plataforma pondera os tipos pelo investimento de 2026.
- Veredito: acima de +0,25 = melhorou; abaixo de −0,25 = piorou; no meio =
  misto.

### Conversão

CPL = investimento em redes e Google ÷ leads. É a mesma conta das páginas de
campanha do dashboard.

### Off-line

TV e rádio não têm audiência nas fontes. Por isso mostram só execução e custo
por inserção; a rádio sinaliza o que passou de 2× a mediana.

O DOOH é comparado dentro da mesma unidade, contra a mediana do grupo:

- **Unidades**: custo por mil impactos (MUB, shopping, aeroporto) ou custo por
  inserção (painéis).
- **Destaque**: no máximo a metade da mediana.
- **Atenção**: 2× a mediana ou mais.

### Tráfego

- **Mídia paga**: tudo o que não é orgânico, direto, referência, e-mail ou
  social orgânico.
- **Custo por sessão**: investimento ÷ sessões com a UTM do veículo.
- Sessões de campanhas de 2025 que rodaram em janeiro ficam fora do cálculo.

## Limitações conhecidas (extração de 14/12/2026)

- **API 00px** fora do ar (HTTP 502 até na raiz do servidor). Ficam pendentes:
  - GO ON e 20 portais regionais da Etapa 2;
  - IDEAL e Zoox no Círio.

  Basta rodar `npm run dados` quando ela voltar.
- **Template 343** (regionais do Custeio) volta vazio.
- **Sem relatório de entrega**:
  - Uber (R$ 199.938);
  - Google AON 2S (R$ 300.000);
  - patrocínios e projetos multimeio.

  Mídia Minds só aparece no GA4.
- **TV e rádio** sem GRP/TRP.
- **DOOH sem valor** lançado: NEOOH (Capital de Giro) e Legacy (Custeio).
- **Zap Media · Capital de Giro**: 20.243 cliques reportados para 2 sessões no
  GA4. Vale checar as UTMs.
- **IDEAL no Custeio**: o valor (R$ 299.999) vem da proposta "Internet
  Programática" da Escala, a única proposta sem veículo nomeado.
- **"Rentável"** aqui é eficiência de mídia. Retorno em crédito contratado não
  está nas fontes do dashboard.

## Estrutura

```
scripts/
  fontes.mjs          busca e cache de cada fonte
  util.mjs            números pt-BR, chave de veículo (igual ao dashboard)
  extrair-dados.mjs   regras e cálculo → src/data/snapshot.json
src/
  data/snapshot.ts    tipos do snapshot
  slides/             Abertura, Digital, Redes, Offline, Fechamento
  slides/ui.tsx       formatação, selo de status, tabela em grade
  deck/               motor da apresentação (da casca COPAC)
```
