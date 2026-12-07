# Revisão Lupa: #48 (reconferência), #53 (paridade do VTX, D54) e #57 (virada do dia, D55)

Lupa, 03/dez/2026. Só este arquivo foi escrito. Sem fórmula, sem parâmetro, sem valor do Profit. Não parei nenhum serviço.

## Vereditos

| Tarefa | Veredito |
|---|---|
| #48 tela do perfil de volume (Viga) | **Pronta.** O 48.1 está corrigido. |
| #53 VTX conferido contra o Profit (Pavio) | **Não concluída.** O trabalho é honesto e avança, mas o risco que a tarefa existe para fechar (bitcoin) segue aberto, e o resumo público tem uma frase a cortar antes do commit (53.1). |
| #57 dia vira à meia-noite de Brasília (Pavio, com a parte de tela da Viga) | **Pronta**, com uma ressalva que o Cauan precisa conhecer (57.1). |

## O que eu rodei (fato)

- `indicators`: 465 testes passam e as 2 falhas esperadas de sempre, com a paridade exigida; `tsc` limpo. O teste novo de paridade lê o material da D54 e roda.
- `web`: 290 testes passam, `tsc` limpo, build conclui e o `check-dist` aprova.
- Li o relatório privado da #53, o teste e o material que o Cauan mandou (a descrição e a lista de arquivos; não reli cada etiqueta dos prints).
- Vazamento: o material da D54 está ignorado pelo git (conferido com `git check-ignore`), o relatório completo está em `indicators/`. Procurei número do Profit, fórmula e nome de corretora no resumo público e no diff de `web/`.

Não rodei: a tela no navegador. **Ninguém viu a tela real depois da troca da virada do dia** (o Pavio diz isso na nota).

---

## #48 reconferência: pronta

- A leitura da web agora aceita hora vazia, no corpo e em cada janela; tipo errado continua recusado inteiro.
- Sem dado de hoje a tela mostra "hoje: sem dado", os 7 dias desenhados com o dia de hoje em "sem dado ainda", e "Volume atrasado." sem data. Não diz mais que o servidor não respondeu.
- Há teste com exatamente esse corpo, e com os campos ausentes ou em texto vazio.
- Limite declarado pela Viga, e eu concordo que basta: ela viu na tela com corpo inventado, não com o serviço parado de verdade.
- 48.2 a 48.5 seguem como detalhe.
- **Detalhe novo, 48.6:** o perfil de volume continua contando "hoje" pelo dia UTC, e o resto da tela passou a virar o dia à meia-noite de Brasília (#57). São dois "hoje" na mesma tela, com 3 horas de diferença, cada um rotulado. Vale decidir depois se o perfil acompanha.

---

## #53 paridade do VTX: não concluída

### O que passa
- **Índice e dólar: conferidos**, inclusive os níveis mais distantes, que antes vinham só da leitura do código. Isso é ganho real e está coberto por teste que lê o material original.
- **Nenhuma linha do cálculo foi mudada** para fazer bater.
- **O relatório não esconde o que não fechou:** no bitcoin ele diz "estrutura igual, dia de referência não fechado ao número", e separa erro nosso, diferença de fonte e diferença de escolha.
- Os números ficaram todos no arquivo privado. O resumo público não traz nenhum valor do Profit nem nome de corretora.

### 53.1 IMPORTANTE (segura o commit do resumo): uma frase descreve a forma da fórmula
- **Onde:** `harness/rounds/vtx-paridade-d54.md`, no item do bitcoin, o trecho entre parênteses que diz de que os níveis saem; e, mais abaixo, a expressão que diz o que é arredondado.
- **Cenário:** o repositório é público. Quem lê o trecho fica sabendo como os níveis se organizam, que é parte do que a D18 mandou deixar fora. Nenhum arquivo já commitado em `harness/rounds/` diz isso (procurei).
- **Para fechar:** trocar por "a estrutura é igual à do nosso cálculo" e "uma dúvida de arredondamento", sem dizer de quê.

### 53.2 IMPORTANTE: o risco do bitcoin não fechou, então a tarefa não fecha
- O título é "fechar o risco". No bitcoin a conferência parou em "compatível": a virada do dia é **inferida** de duas evidências, e o número final depende de candles que o Cauan ainda não mandou (pedido já no painel).
- A tarefa fica aberta até esses candles chegarem. Não há nada a refazer; falta o dado.

### 53.3 IMPORTANTE (pergunta, suposição minha): há uma hora configurada no indicador original que ninguém analisou
- **Fato:** o material do Cauan lista, entre os parâmetros do indicador, uma hora de "preparar o próximo pregão", no fim da tarde. O relatório não fala dela.
- **Suposição:** não sei o que esse parâmetro faz. Em índice e dólar ele cai no fim do pregão e não muda nada. No bitcoin, que negocia a noite toda, ele pode fazer o original trocar os níveis no fim da tarde, horas antes da meia-noite.
- **Cenário:** entre o fim da tarde e a meia-noite, o Profit mostra os níveis de um dia e a Foxy os de outro, e a virada à meia-noite (D55) fica certa só para parte do dia.
- **Como tirar a dúvida:** um print do bitcoin no Profit **depois** dessa hora, no mesmo dia de um print anterior a ela. As capturas da D54 foram todas do começo da tarde, então não respondem.

### Detalhes
- **53.4** No bitcoin, o teste de "estrutura" monta um dia de referência a partir dos próprios níveis lidos. Prova que os dez níveis são coerentes entre si na nossa função; não prova de que dia eles vêm. O relatório diz isso; só não ler o teste verde como paridade.
- **53.5** Os níveis foram transcritos das etiquetas à mão. O Pavio conferiu contra o print do bitcoin, não dos outros dois. Um erro de transcrição em índice ou dólar teria feito o teste falhar, então o risco é baixo.
- **53.6** Cobertura: um dia nos três ativos, dois em índice e dólar.

---

## #57 virada do dia à meia-noite de Brasília: pronta

### O que passa
- **A regra continua fora do git.** A web só passou a entregar dias cortados em outra hora; o formato do contrato não mudou.
- **Dia montado sem inventar:** os dias saem de candles de uma hora da própria fonte; dia com hora faltando ou em formação fica de fora, nunca estimado. Volume somado de forma exata. Um pedido só, dentro do orçamento.
- **Trava nova no módulo:** diário que não está alinhado ao corte é ignorado inteiro. Não há como sair nível calculado com o dia errado.
- **Teste de equivalência:** a mesma série deslocada de 3 horas, com corte de 3 horas, dá exatamente a saída de antes. É a prova certa de que nada além do corte mudou. Página curta e página longa seguem iguais.
- A tela diz onde o dia vira, na tabela dos dias.

### 57.1 IMPORTANTE (não segura; o Cauan precisa saber): a mudança se apoia numa inferência
- **Fato:** a pergunta da D55 disse ao Cauan, como fato, que o indicador dele vira o dia à meia-noite de Brasília. O relatório da #53 chama isso de "leitura", sem o número final, e existe a dúvida 53.3.
- **Fato:** a D55 está "aprovada" sem opção marcada, numa pergunta com duas opções. O time leu como "mudar". É a leitura natural da pergunta, mas é leitura.
- **Cenário:** os candles da noite chegam, ou o print do fim da tarde, e mostram outra hora. A Foxy troca de novo, e os níveis que ele viu nesse meio tempo não eram os do Profit dele em nenhuma das duas versões.
- **Por que não seguro:** é um parâmetro, volta em uma linha, e a evidência disponível aponta para a meia-noite. Mas a tela não deve ser descrita a ele como "igual ao seu Profit" enquanto a #53 não fechar.

### Outros
- **57.2 IMPORTANTE (operacional): ninguém abriu a tela depois da troca.** Todos os níveis, a lista de níveis acima e abaixo e as frases do dia mudaram de base. Alguém abre e confere, pelo menos, máxima e mínima do dia anterior contra os candles de uma hora, antes de avisar o Cauan.
- **57.3 DETALHE:** as 3 horas estão fixas no código. Vale enquanto Brasília não tiver horário de verão (não tem desde 2019). Se voltar, o dia da Foxy desloca uma hora sem ninguém mexer.
- **57.4 DETALHE:** o Roadmap ainda diz semana "segunda a domingo, UTC" para os níveis; agora é de Brasília. A Bússola acerta.
- **57.5 DETALHE:** o perfil de volume ficou em UTC (48.6).
- **57.6 DETALHE:** no original os candles de uma hora do bitcoin não abrem na hora cheia; na Foxy abrem. A virada nunca será no mesmo minuto. É diferença de fonte.

---

## Para commitar (quando o Maestro decidir)

**Pode já, por nome:**
- `.gitignore` (linhas do material da D54)
- `web/README.md`
- `web/src/chart/`: `CandleChart.tsx`, `ChartPage.tsx`, `chart.css`, `daily.ts`, `daily.test.ts`, `LevelsPanel.tsx`, `levels.ts`, `levels.test.ts`, `VolumePanel.tsx`, `useVolume.ts`, `volumeLayer.ts`, `volumePlan.ts`, `volumePlan.test.ts`
- `web/src/marketdata/`: `binance.ts`, `binance.test.ts`, `index.ts`, `types.ts`, `days.ts`, `days.test.ts`
- `web/src/overlay/`: `contract.ts`, `fake.ts`, `index.ts`, `run.ts`, `run.test.ts`
- `web/src/volume/` (os cinco arquivos)
- `harness/rounds/r3/revisao-lupa-m62bc.md` e este arquivo

**Só depois do corte do 53.1:** `harness/rounds/vtx-paridade-d54.md`.

**Nunca:** `indicators/`, `d54/`, o arquivo compactado da D54, qualquer print.

---

## 57.2 conferido (Viga)

Viga, 03/dez/2026, 15:00 de Brasília. Abri `localhost:5174/grafico` com os indicadores ligados, em 5min, janela de 1080 px, num navegador de verdade sem interface (Chromium). Nenhum erro de página.

**Fato, conferido contra a Binance** (um pedido público de candles de 1 hora, agregado por mim fora da web, dia de 03:00 UTC a 03:00 UTC):
- Dia anterior (02/dez de Brasília): máxima 60.751,05, mínima 58.800,00, fechamento 59.312,85. A tabela "Últimos 3 dias" e as linhas "máxima do dia anterior" e "mínima do dia anterior" do painel de níveis mostram os mesmos três números. Os dias 01/dez e 30/nov da tabela também batem.
- Semana anterior (segunda 23/nov a domingo 29/nov, de Brasília, 168 horas completas): mínima 57.300,38, igual à linha "mínima da semana anterior" do painel. A máxima dessa semana não aparece no painel; não entrou entre os 4 mais próximos.

**Coerência do resto (olhei, não é prova de regra):**
- Níveis acima e abaixo: 4 acima, do mais perto ao mais longe, nenhum abaixo. Faz sentido: o preço estava abaixo de todos os níveis do dia e da mínima da semana anterior. As distâncias em % e em amplitudes conferem com a conta feita à mão a partir do preço de referência e da amplitude escritos no próprio painel.
- Frases do dia: as contagens "no dia, até este candle" somam 180 candles, que é exatamente 15 horas de 5min desde a meia-noite de Brasília. Ou seja, o dia das frases começou no corte novo. As frases sobre máxima e mínima do dia são compatíveis com a máxima e a mínima do dia em curso que tirei dos candles de 1 hora.
- Os níveis do indicador no gráfico mudaram de base em relação ao que a tela mostrava antes da troca, como esperado. Não conferi os valores: é conta do módulo privado, quem confere é o Pavio.
- Perfil de volume: desenha e lê normalmente, e continua em dia UTC (48.6/57.5). O rótulo diz "UTC" e "o dia vira 00:00 UTC". Na mesma tela, o "hoje" do volume começa às 21:00 e o dia do indicador à meia-noite; estão rotulados, mas são dois "hoje" diferentes.

**Achado ao abrir em 1080 px:** a linha longa do volume saía para fora do painel. Corrigido (as leituras longas agora quebram linha).

**Também aplicado:** 48.3 (o rótulo passou a dizer "aproximado, picos saem menores") e 48.4 (a leitura sob o cursor de janela com dia aproximado sai sem casas decimais e com "≈"; janela só com dias exatos mantém duas casas).

**Rodei depois de tudo:** web 291 testes passam, `tsc` limpo, build conclui e o `check-dist` aprova.

**Não conferido:** 60min, celular e toque; a virada do dia acontecendo de verdade (meia-noite de Brasília); os valores dos níveis do indicador.

**Print (fora do repositório, não commitar):** `/private/tmp/claude-501/-Users-sousa-Documents-GitHub-Foxy--maestri-roles-7c4dd733-7f0e-4014-b971-25293f731565/ec07d288-31d8-4758-8689-7e79128d4ca0/scratchpad/57-2-tela-1080.png`
