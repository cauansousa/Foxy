# M4a — fontes de dado da B3 (WIN, WDO, BIT) para uso pessoal

Tarefa #14, Tick, 02/dez/2026. Só pesquisa, nada construído nem contratado. Atualizado no mesmo dia com as respostas do Cauan (D15, D16, D17) e a revisão da Lupa.
Caso: 1 pessoa física (D3), software próprio, sem redistribuição, máquina principal é um Mac.

**Como ler:** FATO = li em página ou documento oficial (link ao lado). NÃO VERIFICADO = a página não abriu ou não diz. SUPOSIÇÃO = leitura minha.

## Resumo

**Situação hoje: B3 ao vivo (M4b) não é viável.** O Cauan respondeu que não terá máquina Windows (D15) e que o teto de gasto é zero (D16); com isso toda rota verificada aqui está fechada. Só reabre se o teto subir para a faixa da Cedro (a partir de R$ 439,90/mês), se aparecer uma máquina Windows, ou se a corretora dele confirmar uma API de dados sem custo.

1. **A licença da B3 não é o bloqueio, com uma condição.** A política vigente prevê exatamente este caso (pessoa física não profissional lendo o dado em programa próprio) com tarifa de R$ 0,00/mês em 2026 e R$ 2,10/mês em 2027. Quem reporta à B3 é o distribuidor, não o usuário. A condição: essa tarifa só vale se o contrato do distribuidor permitir e controlar o uso por programa; sem isso, a leitura por programa não está coberta. Nenhum contrato de distribuidor foi lido.
2. **O bloqueio é o caminho de entrega.** Só achei uma API de rede que roda no Mac com preço público: Cedro, de R$ 439,90 a R$ 1.033,50 por mês. As outras rotas oficiais (ProfitDLL da Nelogica, MetaTrader 5 com Python) só rodam em Windows.
3. **Não achei API de dados da corretora do Cauan para pessoa física.** O portal de desenvolvedor deles é de pagamentos. NÃO VERIFICADO por inteiro: as páginas da corretora não abriram.
4. **Tirar o dado da tela não vale.** Profit no Mac não exporta nada; TradingView proíbe uso por programa; o site da B3 proíbe coleta automatizada.
5. **Recomendação:** não contratar nada e não pedir cotações agora. Seguir com a prova offline do indicador (M2a) e o gráfico de cripto (M1).
6. **Bitcoin sai da dependência da B3.** O Cauan respondeu (D20) que o "BTCFUT" que ele acompanha no Profit é da B3, mas que o indicador é genérico e pode rodar no bitcoin da Binance. Consequência: para bitcoin ao vivo usamos a fonte de cripto do M1, sem licença nem distribuidor da B3; o bloqueio do M4b fica só em WIN e WDO. NÃO VERIFICADO: o código do contrato que aparece no gráfico dele não é BIT e o passo de preço observado na série não bate com o da página oficial do BIT; não sei explicar a diferença. Deixa de importar se o bitcoin vier da Binance. Atenção: o preço da Binance é em dólar (USDT) e o do Profit é em real, então níveis e sinais dos dois não são comparáveis número a número.

## 1. O que a B3 exige

Fontes: [Política de Consumo V1.2.1](https://www.b3.com.br/data/files/4F/25/23/55/5D881A10F75B881AAC094EA8/Politica%20de%20Consumo%20de%20Market%20Data%20B3%20V1.2.1.pdf) (vigente desde 01/11/2026), [Política Comercial 2026](https://www.b3.com.br/data/files/85/35/A3/7F/5D881A10F75B881AAC094EA8/Politica%20Comercial%20de%20Market%20Data%20B3%202026%20V1.2.1.pdf), [Política Comercial 2027](https://www.b3.com.br/data/files/DB/35/0B/79/6D881A10F75B881AAC094EA8/Politica%20Comercial%20de%20Market%20Data%20B3%202027%20V1.2.1.pdf). As tarifas abaixo eu conferi no texto dos dois documentos comerciais.

FATOS
- **Tempo real** é qualquer entrega com menos de 15 minutos de atraso. Dado atrasado também exige licença do distribuidor; não é "livre".
- **Programa próprio é uso "non-display"** (algoritmos, automações, programas, APIs). Tela de plataforma é "display".
- **O caso do Cauan tem nome na política:** item 5.1.2, "Aplicação Non-Display Não Profissional", para pessoa física que não se enquadra como profissional, fora do co-location.
- **Tarifa por conjunto de dados, por mês, nacional:**

| Item | 2026 | 2027 |
|---|---|---|
| Programa próprio, não profissional | R$ 0,00 | R$ 2,10 |
| Tela, não profissional | R$ 1,86 | R$ 2,10 |
| Programa próprio, profissional (trading) | R$ 500,00 | R$ 1.000,00 |

- **WIN e WDO estão no conjunto "Futuros"; BIT está no conjunto "Cripto".** Os dois são cobrados juntos até 2027 e separados a partir de 2028.
- **Condição do 5.1.2:** o distribuidor só pode reportar esse uso se o contrato dele com o cliente previr o controle do usuário e da finalidade. Na prática, o contrato do distribuidor precisa permitir uso por programa.
- **O usuário não assina nada com a B3;** a relação é só com o distribuidor.
- **Plataforma de tela não pode virar API:** a política diz que a entrega "display" não pode ser feita por API nem para "download massivo dos dados para manipulação ou inclusão em processos automatizados".
- **Vira "profissional" quem usa com fim comercial:** sala de sinais, copy trade, curso, transmissão ao vivo, relatórios. Aí a tarifa sobe para a linha de R$ 500+.
- **Acesso direto à B3** (rede RCB ou co-location) não existe para pessoa física; a licença de uso próprio com acesso direto é para pessoa jurídica e custa R$ 3.200/mês por conjunto.
- **Site da B3:** as páginas de boletim diário e histórico trazem aviso de que "é expressamente vedada a coleta automatizada [...] para quaisquer finalidades, comerciais ou não". Baixar por script viola o termo.
- **Contratos** (páginas de produto da B3): BIT, tick de R$ 20 por bitcoin, contrato de 0,01 bitcoin, pregão 09:00–20:00. WIN, tick de 5 pontos, R$ 0,20 por ponto, pregão 09:00–18:25. WDO, pregão 09:00–18:30. "WINFUT" é apelido de plataforma, não código da B3. O tick do BIT acima vale para o contrato BIT da B3; a série "BTCFUT" do Profit do Cauan mostra outro código de contrato e a diferença não foi explicada (ver resumo, item 6).

NÃO VERIFICADO / ambíguo
- Se guardar candles próprios para uso pessoal é livre. A política só veda guardar "com o intuito de desenvolvimento de produtos".
- Se um indicador pessoal conta como "dado derivado" vedado (§13). O texto amarra a vedação a criação e comercialização. SUPOSIÇÃO: uso pessoal sem venda fica fora.
- Tick do WDO (0,5 ponto) veio de tabela de 2022; a página do produto deu erro. Horários de WIN e WDO vêm de páginas sem data.
- Quantos dias de negócio a negócio o boletim diário mantém.

## 2. Fontes

| Fonte | Roda no Mac | Custo | Ao vivo | Histórico | Licença para programa próprio |
|---|---|---|---|---|---|
| **Cedro Market Data Cloud** | Sim (REST e WebSocket) | R$ 439,90 a 1.033,50/mês | Sim, por plano: NÃO VERIFICADO | Candle de 1 min: 3 meses (planos PRO e PREMIUM). Sem negócio a negócio retroativo | Planos "exclusivos para uso Próprio PF, sujeito a auditoria"; sem redistribuição |
| **Nelogica ProfitDLL** | Não (biblioteca Windows; Linux só via Wine) | Não publicado, por e-mail | Sim, negócio a negócio e livro | Negócio a negócio, 30 dias, 10 dias por pedido | Termos não encontrados: NÃO VERIFICADO |
| **MetaTrader 5 + Python** | Não (pacote Python só Windows) | Depende da corretora: NÃO VERIFICADO na corretora do Cauan | Sim, pela corretora | Barras e ticks pelo terminal; profundidade NÃO VERIFICADA | Depende do contrato da corretora: NÃO VERIFICADO |
| **Exportar do Profit** | Não (no Mac não exporta) | Já incluso no Profit | Só no Windows, via RTD/DDE para planilha | CSV: 2 anos de candles; negócios: WIN 8 dias, WDO 30 dias | SUPOSIÇÃO: é tela, não API; serve para prova offline, não para feed |
| **API da corretora do Cauan** | — | — | Não encontrada | — | — |
| **TradingView** | Sim, só para olhar | R$ 5 a 10/mês + plano pago | Sim, na tela | Exportação manual | Proíbe uso por programa e coleta automática |

### Cedro Market Data Cloud
FATOS ([preços](https://www.marketdatacloud.com.br/precos/), [termos](https://www.marketdatacloud.com.br/termos-de-uso/), [documentação](https://developers.cedrotech.com/reference/market-data-introduction))
- Distribuidor licenciado pela B3 para futuros ([lista da B3](https://b3.com.br/pt_br/market-data-e-indices/servicos-de-dados/market-data/distribuidores/distribuidores-licenciados/)).
- Cobre o segmento BM&F em todos os planos. Entrega por WebSocket, REST (JSON ou XML) e TCP.
- Planos para pessoa física, valor por mês no pagamento anual / mensal:
  - Basic: R$ 439,90 / 659,85. Cotações e negócios, 50 ativos no WebSocket, candle de 1 min só do dia.
  - PRO: R$ 579,90 / 869,85. Acrescenta livro completo, 100 ativos, candle de 1 min de 3 meses.
  - PREMIUM: R$ 689,00 / 1.033,50. Acrescenta arquivo diário de negócio a negócio e 5 anos de fim de dia.
- Sem teste grátis. O arquivo de negócio a negócio não tem retroativo: só a partir da assinatura.
- Termos: "não pode ser redistribuído pelo USUÁRIO"; a B3 pode auditar.

NÃO VERIFICADO: se cada plano é tempo real ou atrasado, se a tarifa da B3 está inclusa, se cobre BIT, latência em número (só dizem "baixa latência").

### Nelogica ProfitDLL (Data Solution)
FATOS (central de ajuda da Nelogica: [visão geral](https://ajuda.nelogica.com.br/hc/pt-br/articles/22396517026203), [requisitos](https://ajuda.nelogica.com.br/hc/pt-br/articles/11166353435035), [contratação](https://ajuda.nelogica.com.br/hc/pt-br/articles/51583791325211), [Linux](https://ajuda.nelogica.com.br/hc/pt-br/articles/54973527417243))
- "Biblioteca nativa do Windows" com cotação negócio a negócio, livro, histórico e ordens. Há um modo só de dados.
- Requisitos: Windows, aplicação 64 bits, código de ativação. Sem REST nem WebSocket.
- Histórico é de negócios, não de candles: 30 dias, no máximo 10 dias por pedido. O candle é montado por quem consome.
- Linux: tutorial oficial rodando Python de Windows dentro do Wine. macOS: nenhuma menção.
- Uma conexão por licença; o Profit aberto não conflita com ela.
- Preço não publicado: pedir por e-mail ao comercial. Público inclui "traders pessoa física avançados".
- Nelogica é distribuidor licenciado pela B3 para futuros.
- Produto separado, "Base Histórica": CSV de minuto e de negócio desde 1994, compra única, preço não publicado.

NÃO VERIFICADO: preço, termos de uso (pessoal x redistribuição), se cobre BIT, se roda em Mac via Wine. Há contradição nas páginas da própria Nelogica sobre o histórico (30 dias numa, "mais de 30 anos" noutra).

SUPOSIÇÃO importante: só esta fonte entrega a mesma série que o Cauan vê no Profit. "WINFUT" é uma série contínua montada pela Nelogica; outro fornecedor pode emendar os vencimentos de outro jeito, e aí os níveis do indicador não batem com o Profit. Vale para Cedro e MetaTrader até alguém comparar.

### MetaTrader 5 + Python
FATOS ([documentação MetaQuotes](https://www.mql5.com/en/docs/python_metatrader5), [pacote](https://pypi.org/project/MetaTrader5/), [instalação no Mac](https://www.metatrader5.com/en/terminal/help/start_advanced/install_mac))
- O pacote Python lê barras e ticks de um terminal MetaTrader instalado na mesma máquina.
- O pacote só é publicado para Windows 64 bits.
- O terminal para Mac é o de Windows empacotado com Wine.

NÃO VERIFICADO: custo do MetaTrader 5 na corretora do Cauan (o site lista a plataforma, a página não abriu), se o dado de futuros em tempo real vem incluso, se tem BIT, profundidade do histórico, se o contrato da corretora permite ler por programa, e se o pacote Python funciona dentro do Wine do Mac.

### Profit (o que o Cauan já tem)
FATOS ([Profit no Mac](https://ajuda.nelogica.com.br/hc/pt-br/articles/10906592706587), [exportação](https://ajuda.nelogica.com.br/hc/pt-br/articles/360044287672))
- Versão Mac não tem exportação de CSV, exportação via DDE/RTD, editor de estratégias nem automação.
- A página de ajuda diz que a versão Mac existe para os planos da própria Nelogica e não para as versões cedidas por corretoras. NÃO VERIFICADO na prática: o Cauan usa Profit no Mac e respondeu (D17) que é pago pela corretora. Ou a página está desatualizada, ou a corretora custeia um plano da própria Nelogica. Isso muda a quem perguntar sobre licença de uso do dado.
- No Windows exporta candles (até 2 anos; limite de 20 mil a 100 mil candles conforme o plano) e negócios (WIN 8 dias, WDO 30 dias).
- A Nelogica sugere máquina virtual Windows no Mac, mas não dá suporte.

### Não servem
- **TradingView:** tempo real da B3 por R$ 5 a 10/mês, mas os termos dizem "only for personal use", proíbem "any form of non-display usage" e coleta por robô ([políticas](https://www.tradingview.com/policies/)).
- **brapi.dev:** futuros só de fim de dia, atualizados uma vez por dia.
- **HG Brasil, Dados de Mercado, Twelve Data, EODHD, Databento, dxFeed, Polygon, Alpha Vantage:** sem futuros da B3 em tempo real.
- **Bloomberg, LSEG, ICE, Broadcast, Valor PRO, Enfoque:** terminal ou contrato de empresa, preço sob consulta; não verifiquei em detalhe.
- **Não checados:** Barchart, CQG, TraderData, Tryd, Interactive Brokers.

## 3. Recomendação

**Não contratar nada e não pedir cotações agora.** Com D15 (sem Windows) e D16 (teto zero), nenhuma rota verificada cabe. O M2a já prova o indicador com candles exportados do Profit, então nada fica parado por isso.

O roteiro abaixo fica guardado para o dia em que o teto ou a máquina mudarem:

1. **Pedir três cotações, custo zero** (o Cauan envia; as perguntas estão na seção 4).
2. **Decidir pela máquina:**
   - **Se houver um Windows ligado no pregão** (computador, máquina virtual no Mac ou servidor alugado): ProfitDLL é a primeira escolha, por ser a mesma série do Profit; MetaTrader 5 é o plano B se sair de graça pela corretora.
   - **Se for só Mac e sem máquina virtual:** Cedro plano PRO, R$ 579,90/mês no anual. É a única opção verificada, e é cara para um usuário só.
3. **Antes de assinar qualquer uma,** comparar um dia de candles da fonte com o Profit (mesma abertura, máxima, mínima e fechamento em WINFUT 5 min e BTCFUT 60 min).

**O que isto muda para o M4b (para Viga e Pavio)**
- Toda fonte da B3 exige credencial, então o adaptador não pode morar no navegador como no M1: precisa de serviço próprio.
- Com ProfitDLL o serviço roda em Windows e monta o candle a partir de negócios.
- O corte do dia deixa de ser 00:00 UTC e passa a ser o pregão (09:00 até o fechamento de cada contrato), e existe ajuste diário.
- O histórico ao vivo é curto em todas as opções (30 dias a 3 meses); para mais que isso, o serviço precisa guardar os próprios candles.

**Riscos**
- Usar o software para sinal, sala, curso ou transmissão muda a classificação para profissional e a tarifa da B3 para R$ 500+ por mês por conjunto.
- A tarifa de 2027 já tem valor; a de 2028 separa o conjunto Cripto do de Futuros.
- Preço da Nelogica desconhecido: pode sair mais caro que a Cedro.

## 4. Perguntas para as cotações

**Nelogica** (comercial, licença "DLL Feed")
- Preço mensal e taxa de adesão para pessoa física, só dados, sem roteamento.
- Cobre BIT além de WIN e WDO? Entrega a série contínua (WINFUT, WDOFUT, BITFUT) igual à do Profit?
- Profundidade real do histórico pela DLL: 30 dias ou mais?
- Termo de uso permite programa próprio para uso pessoal? A tarifa da B3 está inclusa?
- Funciona em máquina virtual Windows num Mac com processador Apple?

**Cedro** (Market Data Cloud)
- Os planos Basic e PRO são tempo real ou atrasados?
- Cobre BIT? Quais os símbolos de WIN, WDO e BIT, e existe série contínua?
- A tarifa da B3 está inclusa no preço? Existe período de teste?

**Corretora do Cauan**
- MetaTrader 5 tem custo? Vem com futuros em tempo real, incluindo BIT?
- Existe alguma API de dados para cliente pessoa física?
- O contrato permite ler o dado por programa próprio?

## 5. Perguntas para o Cauan (no painel)

Respondidas: máquina Windows (D15, não), teto de gasto mensal (D16, zero) e quem paga o Profit (D17, a corretora) e a bolsa do bitcoin do Profit (D20, B3, com liberação para usar o da Binance). Nenhuma aberta.
