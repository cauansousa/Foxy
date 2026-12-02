# Revisão Lupa 1: entregas #12 (M1), #13 (M2a) e #14 (M4a)

Lupa, 02/dez/2026. Nada foi editado além deste arquivo. Este arquivo não contém fórmula de indicador nem valor do Profit.

## Vereditos

| Entrega | Veredito |
|---|---|
| #12 M1 (Viga) | **Pode commitar**, com 1 correção recomendada antes (achado 12.1). O resto vira pendência. |
| #13 M2a (Pavio) | **Não commitar.** A D18 ("deixa fora") proíbe a fórmula no repo público, e `indicators/` e o relatório são a fórmula. O trabalho em si está bom para seguir fora do git. |
| #14 M4a (Tick) | **Pode commitar depois de atualizar** a recomendação com D15, D16 e D17 e resolver 2 contradições. Sem dado pessoal no arquivo. |
| Fora das 3 entregas | **Bloqueia qualquer `git add` amplo:** `harness/board/state.json` e `harness/rounds/r1-m1-escopo.md` (achados G1 e G2). |

## O que eu rodei (fato)

- `web`: `vitest run` = 181 testes passam; `tsc --noEmit` limpo.
- `web`: build sem `VITE_CHART` em pasta temporária: nenhum arquivo contém "binance", "grafico" ou "lightweight". Com `VITE_CHART=1` aparece um chunk separado `ChartPage` (178 kB).
- `indicators`: `vitest run` = 29 testes passam (15 unitários + 14 de paridade, com `d9/` presente); `tsc --noEmit` limpo.
- `git status`: nada em `engine/` nem `contracts/`. O M1 não toca custódia, liquidação nem o `Exchange`.
- Busca dos números de `d9/*.csv` e `d9/esperado_prints.json` em todos os arquivos versionáveis, nos dois formatos de número (ponto decimal e ponto de milhar).
- Binance: `data-api.binance.vision` responde 200 com `access-control-allow-origin: *` a partir desta máquina (peso 2 por chamada).
- `lightweight-charts@5.3.0` e `fancy-canvas@2.1.0`: o hash do lock é igual ao do registro npm; licença Apache-2.0.

Não rodei: testes do `engine` (sem `node_modules`), a tela no navegador, Wi-Fi desligado de verdade. Não conferi o texto das políticas da B3 nem os preços da Cedro; só vi que os links respondem (o da Nelogica devolveu 403 para mim).

---

## #12 M1: gráfico ao vivo (Viga)

Contra o pronto do Roadmap:

| Critério | Estado |
|---|---|
| Rota desligada no build publicado | Cumprido (conferido no build). |
| Sem linha de posição ou liquidação | Cumprido: só a série de candles. |
| Rótulo da fonte | Cumprido: faixa fixa "Preço Binance, não é o preço de liquidação da Foxy". |
| Sem carteira | Cumprido: a rota renderiza fora dos provedores de carteira. |
| Reconexão sem rajada | Cumprido no código: 1 REST em voo, espaçamento de 3 s, espera crescente com teto, pausa do host após 429/418/403. |
| Nada em `engine/` e `contracts/` | Cumprido. |
| Diário e tick mínimo | Cumprido no código; a Viga diz ter conferido no Chrome (não repeti). |
| Rede desligada 1 min, candle fechado igual ao REST | **Cumprido no dado, falha no desenho em um caso** (12.1). |
| Virada do candle de 60 min | Não observada (a Viga declarou). |
| Testes do engine passam | Não rodados por ninguém. Risco nulo (pasta intocada), mas o critério está em aberto. |

**12.1 IMPORTANTE: depois de uma queda, um candle pode ficar desenhado errado.**
Cenário: a rede cai durante o candle A e volta já no candle B. Se a primeira mensagem do stream chegar antes da resposta do REST, o gráfico desenha A como estava na hora da queda (valores velhos, cor de "em formação"). Quando o REST chega com A fechado e correto, a série tem o mesmo tamanho, o mesmo primeiro e o mesmo último candle, e `CandleChart.tsx` (linhas 100 a 103) só redesenha o último. A fica errado na tela até trocar de intervalo; o texto ao passar o mouse mostra o valor certo, ou seja, tela e legenda discordam. O mesmo acontece se o stream pular a mensagem final de um candle.
Li no código, não reproduzi no navegador. O teste da Viga (queda simulada de 70 s) não pega isso se o REST ganhou a corrida. É intermitente.
Correção: redesenhar tudo quando qualquer candle que não seja o último mudar.

**12.2 DETALHE: `package-lock.json`, as 20 marcações `"dev": true` removidas.**
São só os binários por plataforma do `typescript` 7 (`@typescript/typescript-*`). O pacote `typescript` já estava sem a marca no commit anterior, porque dependências de produção o declaram como par opcional; o npm só alinhou os filhos. Nenhuma versão ou hash mudou; entraram apenas `lightweight-charts` e `fancy-canvas`. Efeito: `npm ci --omit=dev` passa a baixar um binário do TypeScript. Inofensivo.

**12.3 DETALHE: a pausa por banimento mora só na memória.**
Cenário: o IP toma 418, a tela mostra "Sem dados", o Cauan aperta F5 algumas vezes; cada recarga manda 3 chamadas a um IP banido. Além disso, resposta de erro sem cabeçalho CORS chega ao navegador sem o código, e aí a pausa do host nunca arma (o código comenta isso; sobra a espera por série, de até 5 min). Com um usuário e cerca de 26 de peso por carga contra um limite de milhares por minuto, chegar ao 429 é improvável. Melhorar depois: guardar a pausa no `localStorage`.

**12.4 DETALHE: tick mínimo e diário não tentam de novo.**
Cenário: a página abre num instante sem rede. O tick fica "indisponível" (e os preços com 2 casas por padrão) e o diário fica sem dados até a próxima meia-noite UTC ou até recarregar.

**12.5 DETALHE: a tela diz "Binance spot", mas não diz que o preço é em USDT.** Na D8 o Cauan falou "em dólar". USDT não é dólar.

**12.6 DETALHE: a trava do build é só uma variável.** Se alguém puser `VITE_CHART=1` no ambiente do host ou num `.env.testnet`, o gráfico vai para o público sem aviso. Sugestão: um passo no CI que falha se o `dist` contiver "binance".

**Bom para seguir:** isolamento do módulo, formato único, preço como texto até a borda da tela, buraco aparece como buraco, nada interpolado, hash da dependência conferido, README diz que os termos da Binance não foram lidos. Os termos continuam sem leitura: aceito só para uso local, como aprovado.

---

## #13 M2a: indicadores (Pavio)

**13.1 BLOQUEIA: a D18 foi respondida "deixa fora" e a fórmula está em arquivos versionáveis.**
`indicators/src/`, `indicators/README.md`, os testes unitários e `harness/rounds/m2a-paridade.md` descrevem a conta inteira dos dois indicadores. Nenhum deles está no `.gitignore`. Cenário: um `git add .` ou `git add harness indicators` publica a lógica do Cauan em `cauansousa/Foxy`; depois de enviado, apagar não desfaz (fica no histórico e em cópias).
Antes de qualquer commit: pôr `indicators/` e `harness/rounds/m2a-paridade.md` no `.gitignore`. Consequência a decidir com o Cauan: esse código passa a existir só no disco dele, sem histórico nem cópia. Um repositório privado resolve; é pergunta para o painel.

**13.2 Dado do Profit em `indicators/` e no relatório: não achei nenhum.**
A busca não encontrou preço do export nem nível lido de print nesses arquivos, nos dois formatos. Os testes unitários usam números inventados (conferi). `d9/`, o zip e `*.psf` estão ignorados pelo git. A frase do relatório "nenhum preço do Profit está em `indicators/` nem neste relatório" é verdadeira. O vazamento que existe está no painel (G1).

**13.3 IMPORTANTE: o SIGMA não está provado, está compatível.** O relatório é honesto nisso; o painel e o Roadmap não.
- O log do painel diz "SIGMA bate nas 34 etiquetas" e o Roadmap define o M2a como "saída bate com o Profit". O que os testes provam: cada etiqueta lida tem alguma etiqueta do mesmo tipo a até 3 candles de distância.
- O próprio teste de sensibilidade mostra que a régua é frouxa: com o período errado, 27 das 34 etiquetas ainda acham par.
- Três das quatro transcrições foram feitas depois de ver o resultado do cálculo, e a quarta teve as horas recalibradas depois. O esperado foi ajustado olhando a resposta.
- A regra de "etiqueta escondida" foi criada para a contagem fechar, com base em um caso.
- Etiqueta a mais não é detectada fora de 3 janelas do WIN. Cenário: o porte emite etiquetas que o Profit não mostra no WDO ou no BTCFUT e o teste passa.
- A tabela de sensibilidade não está nos testes: não é reproduzível e eu não a reproduzi.
Para chamar de provado: alguém que não viu o cálculo (Tick ou o Cauan) transcreve 2 dias-ativo novos, e o teste passa a comparar a lista inteira do dia, não só "tem par".

**13.4 IMPORTANTE: VTX conferido em 8 níveis de 2 dias-ativo.** "Bate exato" é verdade para esses 8. Os quatro níveis mais distantes de cada lado nunca foram comparados com print; vêm só da leitura do bytecode, e a lista de ressalvas do relatório não diz isso. BTCFUT não foi conferido (o relatório diz). A regra de arredondamento segue em hipótese (o relatório diz).

**13.5 IMPORTANTE: tick do BTCFUT em conflito com o M4a.** O Pavio usa um valor deduzido dos preços; o Tick cita outro, lido na página do contrato da B3 (seção "Contratos" do M4a). O tick decide a distância de confirmação do SIGMA e o arredondamento do VTX. Os dois precisam fechar um número antes de qualquer conclusão sobre BTCFUT.

**13.6 IMPORTANTE: a prova só existe nesta máquina.** `d9/esperado_prints.json` não está no zip nem no git. Cenário: `d9/` é apagada ou o teste roda em outra máquina; a paridade é pulada com aviso e o resultado sai verde com 15 testes. Verde sem `d9/` não significa paridade. Guardar o arquivo junto do zip.

**13.7 IMPORTANTE (liga com o M4a): o export usado na prova veio de uma plataforma de tela.** O M4a cita a política da B3 dizendo que entrega de tela não pode alimentar "processos automatizados". Uma prova única e pessoal é risco baixo (suposição minha). Não transformar "exportar do Profit todo dia" em rotina do produto sem ler esse ponto.

**13.8 DETALHE:** o tipo `Candle` está duplicado em `indicators/` e em `web/` sem import entre eles; se um lado mudar, o outro quebra em silêncio. Aceitável agora.

**Bom para seguir:** pacote isolado, separação entre candle fechado (grava) e em formação (não grava), aviso de "não é recomendação" no código e no README, relatório que lista as próprias fraquezas, nenhum dado da B3 nos arquivos do pacote.

---

## #14 M4a: fontes B3 (Tick)

**14.1 IMPORTANTE: a recomendação ficou velha no mesmo dia.**
O documento manda pedir 3 cotações e decidir pela máquina e pelo teto. O Cauan já respondeu: sem Windows (D15 recusada) e teto zero (D16). Com isso, toda rota verificada no documento está fechada: a Cedro custa centenas de reais por mês e ProfitDLL e MetaTrader exigem Windows. Cenário: o Cauan lê "pedir três cotações" e gasta tempo com fornecedores que ele já descartou. O documento precisa dizer em uma linha: com as respostas atuais, B3 ao vivo (M4b) não é viável; só reabre se o teto ou a máquina mudarem.

**14.2 IMPORTANTE: um "FATO" contradiz o que o Cauan disse.**
O documento afirma que o Profit cedido por corretora não tem versão Mac. O Cauan usa Profit no Mac e respondeu na D17 que é pago pela corretora. Ou a página da Nelogica está desatualizada, ou a D17 foi entendida errado. Muda a quem se pergunta sobre licença. Rebaixar para "não verificado" até esclarecer.

**14.3 IMPORTANTE: mesmo conflito do tick do BTCFUT** (ver 13.5).

**14.4 IMPORTANTE: "a licença da B3 não é o bloqueio" depende de uma condição.** A tarifa zero é o que o distribuidor reporta à B3, e só vale se o contrato dele permitir uso por programa (o documento diz isso no corpo). O resumo e a nota da tarefa no painel dizem só "licença não bloqueia". Pôr a condição no resumo.

**14.5 DETALHE:** as tarifas e a data de vigência da política eu não conferi no PDF; quem aprovar deve abrir a tabela citada.

**Fato x suposição:** bem separados, com link por afirmação e lista do que não abriu. É o melhor dos três nisso.
**Dado pessoal:** o arquivo não traz nome de corretora, conta, e-mail nem valores do Cauan; fala só "a corretora do Cauan". Nada de fórmula.

---

## Fora das três entregas, mas no mesmo commit

**G1 BLOQUEIA: `harness/board/state.json` não pode ir para o repo público como está.**
- Tem níveis do VTX lidos de um print do Profit, com o contrato e a data (log do Pavio de 02/dez, 09:47): é dado derivado da B3.
- A mesma linha dá a relação entre os níveis e o passo, que a D18 mandou manter fora.
- Tem respostas pessoais do Cauan: qual corretora paga o Profit e o teto de gasto.
O arquivo está sem rastreio e não está no `.gitignore`. Pôr no `.gitignore` (o painel continua funcionando local) ou limpar essas entradas antes.

**G2 IMPORTANTE: `harness/rounds/r1-m1-escopo.md` resume a lógica dos dois indicadores** na seção do Pavio (linha 14). Menos que o relatório do M2a, mas é o desenho da conta. Com "deixa fora", cortar essa linha antes de commitar o arquivo.

**G3 DETALHE:** `.maestri/` (papéis dos agentes) está sem rastreio e sem regra no `.gitignore`. Não achei dado pessoal lá; falta só decidir se entra.

## Ordem sugerida

1. `.gitignore`: `indicators/`, `harness/rounds/m2a-paridade.md`, `harness/board/state.json`. Cortar a linha 14 do `r1-m1-escopo.md`.
2. Corrigir 12.1 e commitar o M1 sozinho, só com os caminhos da web.
3. Tick atualiza o M4a (14.1, 14.2, 14.4) e commita.
4. Pergunta ao Cauan no painel: onde guardar o código dos indicadores (repositório privado ou só no disco).
5. M2a: transcrição cega de 2 dias-ativo e tick do BTCFUT resolvido antes de marcar como feito.

---

## Reconferência

Lupa, 02/dez/2026, depois das correções. Conferi só #12, #14 e o `git status`. A #13 está em andamento e não foi revista.

### Vereditos finais

| Entrega | Veredito |
|---|---|
| #12 M1 (Viga) | **Pode commitar.** |
| #14 M4a (Tick) | **Pode commitar.** |
| #13 M2a (Pavio) | Não revista. Continua fora do git pela D18 (agora garantido pelo `.gitignore`). |

### O que eu rodei (fato)

- `web`: `vitest run` = 189 testes passam (eram 181; entrou `draw.test.ts`); `tsc --noEmit` limpo.
- `scripts/check-dist.mjs` em build sem `VITE_CHART`: "ok", saída 0. Em build com `VITE_CHART=1`: acusa o chunk `ChartPage` e sai com 1. O script funciona nos dois sentidos.
- `git status`: nada em `engine/` nem `contracts/`.
- Busca de valores de `d9/` e de termos da fórmula em todos os arquivos que o git enxerga.

Não rodei: a tela no navegador, Wi-Fi desligado de verdade, testes do `engine`.

### #12 M1

| Achado | Estado |
|---|---|
| 12.1 candle desenhado errado após queda | **Resolvido no código.** A decisão de desenho foi para `web/src/chart/draw.ts`: se qualquer candle que não seja o último mudou, a série inteira é redesenhada. Tem teste. Não vi no navegador. |
| 12.4 tick e diário sem nova tentativa | **Resolvido.** Os dois tentam de novo com espera crescente (5 s até 5 min) e respeitam a pausa do host. |
| 12.5 preço em USDT | **Resolvido.** "em USDT (não é dólar)" no título, na faixa fixa e no painel de dados. |
| 12.6 trava do build só por variável | **Resolvido.** `npm run build` e `build:testnet` terminam com `check-dist`; o CI já roda `npm run build`, então um build com o gráfico quebra o CI. Build local de propósito exige uma segunda variável. |

Seguem abertos, sem bloquear: 12.3 (pausa por banimento só na memória), virada do candle de 60 min não observada, teste com rede desligada de verdade, testes do `engine` não rodados (pasta intocada; o CI roda no envio). Termos da Binance continuam sem leitura: uso local apenas.

Ao commitar, incluir `web/scripts/check-dist.mjs`, `web/src/chart/draw.ts` e `draw.test.ts`, que são novos.

### #14 M4a

| Achado | Estado |
|---|---|
| 14.1 recomendação velha | **Resolvido.** O resumo abre com "B3 ao vivo (M4b) não é viável" citando D15 e D16, diz o que reabriria, e a recomendação passou a "não contratar e não pedir cotações". |
| 14.2 "fato" contra a D17 | **Resolvido.** Rebaixado para "não verificado na prática", com as duas explicações possíveis. |
| 14.4 condição da licença | **Resolvido.** A condição está no resumo, com a frase "nenhum contrato de distribuidor foi lido". |

Novidade no documento, que eu não conferi: o Tick agora supõe que o "BTCFUT" do Profit do Cauan não é o futuro de bitcoin da B3. Está marcado como suposição e virou pergunta aberta para o Cauan. Isso muda o 13.5 (conflito de tick) e precisa fechar antes de qualquer conclusão sobre esse ativo.

DETALHE: a recomendação ainda diz que "o M2a já prova o indicador". Pelo 13.3, o SIGMA está compatível, não provado. Trocar por "o M2a testa o indicador" quando mexerem no arquivo de novo; não segura o commit.

### `git status`: fórmula e dado do Profit

- No `.gitignore`, conferido com `git check-ignore`: `indicators/`, `harness/rounds/m2a-paridade.md`, `harness/board/state.json`, `d9/`, o zip e `*.psf`. G1 resolvido.
- `harness/rounds/r1-m1-escopo.md`: a linha 14 agora só nomeia os indicadores e cita a D18. G2 resolvido.
- **Erro meu, corrigido nesta reconferência:** a primeira versão desta revisão citava, como exemplo de formato, um preço real do export do Profit. Troquei por texto. Depois da troca, a busca não acha nenhum valor de `d9/` em arquivo que o git enxerga.
- A fórmula não aparece em nenhum arquivo que o git enxerga.

DETALHE para o Cauan decidir: o `r1-m1-escopo.md` ainda diz propriedades gerais dos indicadores (o VTX usa máxima, mínima e fechamento de dias anteriores e não usa o ajuste; o SIGMA confirma em ticks e repinta no candle em formação). Não é a conta, e dali não dá para reconstruí-la. Se "deixa fora" incluir até isso, cortar as linhas 17 a 22 e 99.

Segue sem decisão: `.maestri/` (G3) e onde guardar o código dos indicadores, que hoje só existe no disco do Cauan, sem cópia.

---

## Revisão final #13

Lupa, 02/dez/2026. Conferi só os achados 13.3 a 13.6. Esta seção não traz fórmula nem valor do Profit.

### Veredito

**O M2a pode ser marcado como feito, com este texto: "VTX conferido em parte, SIGMA compatível".** Não pode ser marcado como "provado" nem como "bate com o Profit". O painel e o Roadmap precisam usar a mesma frase.

Uma correção de texto no relatório antes de fechar (13.3b abaixo). Não segura o fechamento, mas a frase errada não deve ser copiada para o painel.

### O que eu rodei (fato)

- `FOXY_REQUIRE_PARITY=1 npm test` em `indicators/`: 48 testes passam e 2 são falhas esperadas, nenhum vermelho. É o número que o relatório informa. `tsc --noEmit` limpo.
- Os três arquivos de esperado em `d9/` são idênticos byte a byte às cópias em `~/Documents/GitHub/Foxy-dados/`.
- `indicators/` e `harness/rounds/m2a-paridade.md` seguem ignorados pelo git.

### O esperado foi ajustado depois do resultado na prova cega 2?

Não achei sinal de ajuste. O que sustenta isso:

- O código do indicador foi alterado pela última vez antes de a segunda transcrição existir; depois dela só o arquivo de teste mudou, como o relatório declara.
- A segunda transcrição não foi alterada depois de criada e é igual à cópia feita segundos depois, fora do repositório.
- A tolerância de hora usada na rodada 2 é a mesma que já valia para esse ativo na minha primeira revisão.
- O teste compara a lista inteira do dia, nos dois sentidos, incluindo as etiquetas que o Tick marcou como de confiança baixa.

Limites dessa conferência: ela se apoia em data de modificação de arquivo, que não é prova forte, e não há histórico de git para confirmar (consequência da D18 e da D19). Que o Tick não viu o cálculo antes de transcrever está declarado no arquivo dele; não tenho como verificar.

### Achados 13.3 a 13.6

| Achado | Estado |
|---|---|
| 13.3 SIGMA "provado" sem prova | **Resolvido no relatório, com uma frase a corrigir.** O resumo agora diz "compatível", a comparação é de lista inteira, a sensibilidade virou teste e os pontos cegos estão escritos como falha esperada. |
| 13.4 níveis do VTX nunca comparados | **Resolvido.** A tabela mostra nível por nível o que foi conferido e o que vem só do bytecode. |
| 13.5 tick do bitcoin | **Resolvido para o produto pela D20** (bitcoin da Foxy é o da Binance, tick vindo do metadado). Na prova, o tick da série do Profit segue "observado no dado, sem fonte oficial", e o relatório diz isso. |
| 13.6 prova só nesta máquina | **Resolvido em parte.** Os dados esperados têm cópia fora do repositório e a paridade obrigatória falha em vez de pular. O código continua sem cópia (ver 13.9). |

**13.3b IMPORTANTE (texto): a frase final do estado do SIGMA diz "lógica de estado provada às cegas em três dias-ativo".** Os testes sustentam menos que isso:
- Dois dias-ativo passaram com tudo declarado antes. O terceiro (o do dólar) falhou na primeira rodada e só passa com a regra de etiqueta visível escolhida depois de ver a falha. O próprio relatório conta isso, mas a frase de conclusão soma os três.
- São 3 dias-ativo de 30, e a régua aceita diferença de dois a três candles. Uma etiqueta um candle ao lado não é detectada.
Trocar "provada" por "passou em prova cega", e dizer "dois dias-ativo sem ajuste e um terceiro só com a regra escolhida depois".

**13.7 (mantido):** o export veio de plataforma de tela. Segue como risco baixo para prova única e pessoal; não virar rotina.

**13.9 IMPORTANTE: o código dos indicadores não tem cópia nenhuma.** Com a D19, `indicators/` existe só neste disco, e por estar ignorado pelo git é apagado por uma limpeza com `git clean -fdx`. Cenário: alguém limpa o repositório para refazer o `node_modules` e o porte inteiro some, sem histórico para recuperar. A pasta `Foxy-dados` guarda só os três arquivos de esperado. O Cauan recusou repositório privado, não uma cópia local: copiar `indicators/` (sem `node_modules`) para `Foxy-dados` e avisar o time para não usar `-x` na limpeza.

**13.10 IMPORTANTE (para o M2b, novo com a D20): o único ativo que a Foxy vai mostrar ao vivo cai no ramo menos conferido do SIGMA.** O BTCUSDT tem tick pequeno. A distância de confirmação desse ramo não tem nenhuma evidência além do bytecode, e, medida em ticks desse ativo, ela fica desprezível perto do preço. Cenário: no gráfico da Foxy quase todo sinal aparece como confirmado logo em seguida, e o Cauan lê "confirmado" como algo que no Profit dele significa outra coisa. Além disso, não existe gráfico do Profit desse ativo para comparar, e o corte do dia do VTX em mercado 24h ainda não foi decidido. Nada disso impede fechar o M2a; a tela do M2b tem que dizer que os níveis e as confirmações não são os do Profit, e a distância de confirmação nesse ativo precisa de decisão do Cauan antes de aparecer.

### O que falta para "SIGMA provado"

1. **Regra de etiqueta visível.** Um dia-ativo em que a regra antiga e a atual deem listas diferentes, transcrito às cegas, passando sem mexer em código, regra ou tolerância. Quem escolhe o dia não pode ser quem transcreve.
2. **Distância de confirmação do ramo de tick pequeno.** Um dia do dólar que distinga a distância certa da errada, nas mesmas condições. Hoje nenhuma transcrição distingue.
3. **Posição exata no candle.** Pelo menos um trecho com print ampliado (cada candle largo o bastante para não haver dúvida de qual é), comparado com tolerância zero. Sem isso, erro de um candle passa.
4. **Cobertura.** Mais dias-ativo cegos por ativo; hoje é um de cada.
5. **Igualdade exata nas comparações da confirmação.** Nenhum caso apareceu nos dados; precisa de um, ou fica como hipótese declarada.

Para o VTX passar de "conferido em parte" a "conferido": um print com os níveis hoje desligados ligados, um segundo dia por ativo, e um dia em que as duas regras de arredondamento deem resultado diferente.

Para o bitcoin da Foxy não há como provar contra o Profit: o que se pode prometer é "a conta é a mesma", e a tela deve dizer isso.

