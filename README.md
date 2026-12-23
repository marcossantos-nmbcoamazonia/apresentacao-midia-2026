# Mídias contratadas em 2026 | Banco da Amazônia

Deck web (33 slides) que cruza o investimento de 2026 com a execução e avalia,
por meio e por veículo, se cada mídia contratada entregou o que custou. O
investimento vem da base consolidada Cálix + Escala (xlsx na raiz do projeto);
a entrega, das fontes que o dashboard do Núcleo de Mídia já lê: planilhas,
AdServer, GA4 e RD Station.

A sequência segue o deck de 2025, mais curta e direta:

1. capa;
2. o ano em números (projetos e investido);
3. execução por agência (executado de aprovado) e por ação; o saldo aparece
   só na coluna da tabela, sem destaque;
4. investimento por meio;
5. resultados gerais;
6. resultados positivos (dois por slide) e alerta dos veículos em atenção;
7. divisor "Por meio" e um slide por meio (internet, mídia exterior, TV, jornal
   e revista, rádio);
8. divisor "Por veículo" e dois veículos por slide, cada um com leitura e
   selo de custo-benefício;
9. observação: as métricas do Fim de Ano (ainda no ar) não entraram na
   contabilização; o investimento nela está no total. O deck não traz
   recomendação de compra: a decisão fica com o banco;
10. obrigado.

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
avisa. Se não houver cache, a pílula de status fica vermelha.

**Para atualizar os números:** rode `npm run dados` e recarregue o deck.

Ao fim, a extração imprime uma conferência contra valores conhecidos do
dashboard: off-line do Custeio, plano da Etapa 2, sessões GA4 e totais de
portais. Também imprime o bloco "Base consolidada", com investido, saldo,
meios e veículos. Leia a conferência antes de apresentar.

## Fontes

Todas vêm pelo `nmbcoamazonia-api` ou pelas APIs que o dashboard já usa. Os
IDs estão em `scripts/fontes.mjs`.

| Fonte | Para quê |
|---|---|
| Base consolidada Cálix + Escala (xlsx local, aba Base Detalhada) | investimento de 2026 por PI, meio, veículo e campanha |
| Controle de investimentos (AÇÕES MÍDIA, RESUMO, PROJETOS) | aprovado e executado por ação, saldo |
| Base · Consolidado / Plano / AdServer 2025 | redes 2025×2026, benchmark de portais |
| GA4 (origem/mídia, consolidado, eventos) | sessões pagas e custo por sessão |
| Capital de Giro, Etapa 2, Custeio, Círio | consolidado de redes, leads, plano e off-line |
| AdServer templates 274, 279, 310, 315, 342, 343 | entrega de portais e programática |
| AdServer GraphQL 00px (7240, 7239, 7268) | GO ON e regionais da Etapa 2; IDEAL e Zoox no Círio |
| RD Station (LPs de Capital de Giro e Custeio) | conversões das landing pages |
| Planos de mídia do Fim de Ano · Manifesto (xlsx locais, rateio Escala e rateio Cálix) | o que ainda vai ao ar em cada veículo (ver "Planos do Fim de Ano") |
| Relatório de entrega dos veículos (`scripts/relatorio-veiculos.mjs`) | entrega informada por veículos sem medição nas fontes (ver "Relatório de entrega dos veículos") |

As credenciais do GraphQL são lidas do código do dashboard
(`../dashboard/src/pages/Campanhas/adserverGraphql.ts`), não copiadas. Os
contratos de portais vêm de `../dashboard/src/data/adserverContratos.ts`.

A extração **não** lê a aba de formulários de leads, que tem dados pessoais. O
deck usa só contagens.

## Regras de leitura

### Investimento e execução

- **Investido**: valor desembolso das PIs de 2026 na base consolidada. A
  extração confere o total com R$ 14.795.612.
- **Fora da conta**: o saldo de 2025 veiculado entre janeiro e março (PROJETOS
  O LIBERAL 2025, PORTAIS REGIONAIS / PROJETO PORTAIS REGIONAIS, LIBTALKS).
- **Saldo**: aprovado no controle (valor 94%) menos o investido.
- **Em veiculação**: campanha que termina depois da data dos dados e começou
  há no máximo 45 dias (hoje, Fim de Ano · Manifesto). Entra no investido, mas
  não na avaliação.
- **Veículo**: em TV, rádio e jornal, o grupo comercial; em internet e mídia
  exterior, o próprio veículo. O cruzamento com a entrega é pelo veículo.
- **Cobertura**: parte da PI fora do Fim de Ano com entrega medida.

### Custo-benefício por veículo

O selo é uma leitura de eficiência, não uma indicação de compra: alguns
veículos entram pela presença regional, não só pela entrega.

| Status | Selo |
|---|---|
| Destaque | Bom custo-benefício |
| No esperado | Custo-benefício médio |
| Atenção | Baixo custo-benefício |
| Sem medição | Necessário solicitar métricas |

- **Bom custo-benefício** só sai com pelo menos metade da PI medida. Abaixo
  disso, um destaque fica com "Custo-benefício médio".
- **Com menos de 1/4 da PI medida**, o selo é "Necessário solicitar métricas".

### Planos do Fim de Ano

`scripts/planos-fim-de-ano.mjs` lê os planos de mídia do Fim de Ano · Manifesto
que estiverem na raiz do projeto: os arquivos com "PLANO DE MÍDIA", "FIM DE
ANO", "MANIFESTO" e "RATEIO ESCALA" ou "RATEIO CÁLIX" no nome. De cada agência,
vale o mais recente. Só as abas visíveis entram, e TV aberta e rádio ficam de
fora. A coluna de e-mails dos portais não é lida, e os arquivos ficam fora do
git (`.gitignore`). A soma do orçamento de campanha de cada plano bate com as
PIs do Fim de Ano na base.

O plano serve para saber o que **ainda vai ao ar** depois da data dos dados.
Pagas e bonificadas contam igual. Decisão de 23/12/2026:

- **Entrega abaixo do contratado**: se o plano prevê, depois do fim do contrato
  e na mesma unidade (diárias, cliques, impressões), o que faltou entregar, a
  entrega deixa de ser ponto de atenção. O veículo fica com o próximo ponto, se
  tiver. Com quase nada entregue e tudo previsto, ele passa a "em veiculação".
- **Custo e viewability**: o ponto continua. O cartão mostra o que ainda vai ao ar.
- **Sem medição**: o valor previsto conta como em veiculação, e não como "sem
  relatório". Quando ele bate com uma campanha da base (até 2% de diferença),
  essa campanha aparece como em veiculação.
- **Onde aparece**: no bloco "No plano do Fim de Ano" do cartão do veículo e
  numa nota curta embaixo do selo, na tabela do meio. Só nos veículos com ponto
  de atenção, sem medição ou pendentes.

Sem os arquivos na raiz, a extração segue sem esse ajuste e registra a falta nas
fontes.

### Relatório de entrega dos veículos

A tabela "Relatório NM Banco da Amazônia" (23/12/2026) traz previsto e
realizado dos veículos que estavam sem medição. Os números foram digitados em
`scripts/relatorio-veiculos.mjs`, com o que cada linha significa. Para um
relatório novo, basta acrescentar ou corrigir as linhas ali e rodar
`npm run dados`.

- **Mesma régua dos outros**: o número informado pelo veículo é avaliado pela
  regra do grupo (custo contra a mediana e entrega contra o contratado). Ele
  **não entra** no cálculo da mediana nem no gráfico dos outros veículos, para
  que o número de um veículo não mude a régua dos demais. Sem CTR e
  viewability, que o relatório não traz.
- **Entrega parcial com o resto no Fim de Ano** (Mídia Minds): a falta é
  coberta pelo plano, e o valor do plano sai do cálculo do CPM.
- **Multimeio** (TV Nazaré: portal, TV e rádio num projeto só): a entrega fica
  comprovada, sem custo a comparar, porque não dá para separar o valor de cada
  meio.
- **Número de uma campanha só** (DOL, no Projeto Diário do Pará): entra como
  informação no texto, sem mexer no custo.
- **Sem números** (UltraOOH, com a Cálix; Uber): nada muda.
- Na mídia exterior, os impactos informados entram na soma do meio e dos
  resultados gerais, e a nota diz de qual veículo vieram.

### "Ou seja" (linguagem do cliente)

Os resultados positivos, o alerta e cada cartão de veículo têm, abaixo do texto
técnico, uma frase destacada em "*Ou seja,*". Ela diz o mesmo sem siglas: o que
ganhamos e o que perdemos ("pagamos menos que em veículos parecidos, mas o
anúncio foi menos clicado que a média"). A frase sai dos mesmos sinais que
definem o selo (custo contra a mediana, viewability, CTR e conclusão contra o
benchmark de 2025, entrega contra o contratado, cobertura). Nas plataformas, a
comparação é com o ano anterior. A frase é editável como os outros textos
(`<id>.ouSeja`).

O cartão mede a própria altura: se o texto ou o "Ou seja" crescer (inclusive
depois de uma edição), o gráfico perde linhas de contexto até caber, com no
mínimo duas.
- **Plataformas** (Meta, Google, LinkedIn): abaixo de 50% de gasto reportado
  sobre a PI, ficam sem medição. Acima disso, o veredito vem da comparação com
  2025.
- **Cartão próprio no deck**: veículos com PI de R$ 140 mil ou mais, fora os
  que estão só em veiculação. A rádio é lida no slide do meio.

### Gráficos

Cada gráfico sai dos mesmos números da leitura (`sinais` e `grafico` no
snapshot, montados em `extrair-dados.mjs`). O componente que desenha é
`src/slides/Grafico.tsx`.

| Onde | Gráfico |
|---|---|
| Portais e programática | CPM efetivo do veículo entre os maiores pares do grupo, com a mediana tracejada |
| Mídia exterior | Custo por impacto ou por inserção entre quem compra na mesma unidade, com a mediana |
| TV | Custo médio por inserção entre os canais, com a mediana |
| Plataformas | Variação de cada KPI em relação a 2025 (pior ← → melhor) |
| Sem medição | PI por campanha, ou PI × entrega medida |
| Positivos | Variação da Meta, leads por campanha, veículos com maior aproveitamento da verba |
| Alerta | PI de cada veículo em atenção e o ponto principal |

Regras dos gráficos:
- **Pares**: um par acima de 4× a mediana fica de fora, para não achatar os
  demais. O próprio veículo aparece sempre.
- **Cores**: lima = bom, salmão = ruim, areia = o veículo sem status, cinza =
  pares de contexto.
- **Rótulos**: todo valor vem escrito na ponta da barra.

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

## Edição de textos

Todo texto do deck abre um modal de edição com o **botão direito**.

- **Restaurar padrão** volta ao texto gerado pela extração.
- **Asteriscos** (`*assim*`) marcam o trecho em destaque.
- **Onde grava**:
  - sem configuração, os textos ficam só no `localStorage` do navegador;
  - com planilha, cada edição grava uma linha na aba **Textos** pela
    `nmbcoamazonia-api` (rotas `GET` e `POST /textos/:planilha`). A aba é
    criada sozinha, com as colunas ID, SLIDE, CAMPO, TEXTO PADRÃO, TEXTO
    EDITADO e ATUALIZADO EM.

Para ligar a planilha:

1. Crie a planilha e compartilhe como **Editor** com a conta de serviço da API.
2. Na Vercel da API, defina:
   - `TEXTOS_CHAVE_EDICAO`: chave de edição; sem ela, a gravação fica desligada;
   - `TEXTOS_PLANILHAS`: ids liberados, separados por vírgula.
3. No deck, crie um `.env.local`:

   ```
   VITE_TEXTOS_PLANILHA=<id da planilha>
   VITE_TEXTOS_API=https://nmbcoamazonia-api.vercel.app   # opcional
   ```

A chave de edição **não** vai no build, porque variáveis `VITE_` ficam
públicas no bundle. O modal pede a chave na primeira gravação e a guarda só no
navegador.

## Limitações conhecidas (extração de 14/12/2026)

- **API 00px** fora do ar (HTTP 502 até na raiz do servidor). Ficam pendentes:
  - GO ON e 20 portais regionais da Etapa 2;
  - IDEAL e Zoox no Círio.

  Basta rodar `npm run dados` quando ela voltar.
- **Template 343** (regionais do Custeio) volta vazio.
- **Sem relatório de entrega**:
  - Uber (R$ 329.187 de PI);
  - Google AON 2S (R$ 300.000);
  - jornais (Grupo RBA e Grupo Liberal);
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
  fontes.mjs            busca e cache de cada fonte
  util.mjs              números pt-BR, chave de veículo (igual ao dashboard)
  base-consolidada.mjs  leitura do xlsx, chaves e nomes de veículo
  extrair-dados.mjs     regras e cálculo → src/data/snapshot.json
src/
  data/snapshot.ts      tipos do snapshot
  slides/Abertura.tsx   capa, números, execução, investimento por meio, resultados
  slides/Sintese.tsx    positivos, alertas e divisores
  slides/Meios.tsx      um slide por meio
  slides/Veiculos.tsx   dois veículos por slide
  slides/Grafico.tsx    barras horizontais dos slides (pares, variação, quebras)
  slides/Fechamento.tsx observação do Fim de Ano e obrigado
  slides/ui.tsx         formatação, selos de status e de custo-benefício
  textos/Textos.tsx     textos editáveis e modal de edição
  deck/                 motor da apresentação (da casca COPAC)
```
