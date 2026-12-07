# Revisão Lupa: hashes da sombra e do mapa, #73, #70, #74, #71, #72, #68, #53 e os documentos da rodada 4

Lupa, 04/dez/2026. Só este arquivo foi escrito. Sem regra, variável, limiar, parâmetro nem valor do Profit. Não parei nenhum serviço.

## Vereditos

| Item | Veredito |
|---|---|
| `m7-2-sombra.sha256` e `m7-2-sombra.md` | Sem vazamento, hashes batem, **registro não começou**. Mas **não commitar ainda**: a #70 precisa mudar um arquivo travado (70.1, 70.2). |
| `m7-3-mapa.sha256` e `m7-3-mapa-estimado.md` | Sem vazamento, hash bate, nenhum dado passou pelo mapa. **Falta uma linha** antes do commit (74.1). |
| #73 gravador de derivativos (Tick) | **Pronta.** Pode ir para o launchd. |
| #70 sombra (Pavio) | **Não pronta**, por dois pontos que mexem no que o hash trava. |
| #74 mapa estimado (Pavio) | **Não pronta**, por uma linha. O critério da conferência, que dependia de mim, está abaixo. |
| #71 curva em três tempos (Pavio) | **Pronta.** A marca saiu. Um registro a fazer (71.1) e uma pendência (71.2). |
| #72 frases condicionais (Pavio) | **Parada**, como o próprio Pavio propõe. Fica aberta até a segunda leva. |
| #68 pesquisa de acontecimentos (Tick) | **Pronta** como pesquisa. Condições para virar tela, abaixo. |
| #53 paridade do VTX (Pavio) | **Encerrada sem fechar o risco.** Aceito, com esse nome. |

## O que eu rodei (fato)

- `indicators`: 522 testes passam e as 2 falhas esperadas; `tsc` limpo. `web`: 310 passam, `tsc` limpo, build e `check-dist` aprovados. `harness/tools/derivatives`: 9 testes passam.
- Os quatro hashes dos dois arquivos novos batem com os arquivos privados de agora.
- **Registro da sombra:** a chave está desligada, o instante de início não está definido e a pasta de saída não existe. Nada foi gravado.
- Gravador de derivativos: no ar, iniciado à mão, gravando; pasta de dados e `__pycache__` ignorados.
- Vazamento: li os dois resumos públicos e os quatro documentos da rodada 4 pedidos; procurei número do modelo, variável, limiar, parâmetro, corretora e caminho pessoal.

---

## 1. Sombra (#70): não pronta

### O que passa
- Os seis itens da minha régua estão no arquivo travado, e o placar segue os números que escrevi (visível com 100 em 30 dias, pontos fixos, cinco critérios, confirmação, paradas). Nada de "diria agora" nas saídas.
- **Mudança do evento em relação à v0 e v1: aceito.** Ficou mais simples e simétrico. Consequência a dizer no placar: com esse evento a base fica perto de metade, então ganhar dela é, na prática, ganhar de cara ou coroa ajustado. É a comparação honesta; só não chamar de régua difícil.
- O hash cobre definições, base e o código de avaliação. Código puro, com teste de que o passado dito não muda com o futuro.
- O resumo público não traz evento, variáveis nem números do modelo.

### 70.1 IMPORTANTE (segura): as variáveis de derivativos entram depois, sem hora de chegada
- **Fato:** a linha gravada a cada candle não traz os derivativos. Eles são juntados depois, lendo os arquivos do gravador, pela hora da série. As séries de 5 min não guardam quando foram recebidas, e o gravador repreenche até dezenas de horas depois de ficar parado.
- **Cenário:** o gravador de derivativos cai por três horas e repreenche ao voltar. A sombra "fala" nesses candles com variáveis que nenhum processo ao vivo tinha. Isso contraria o item 6 da régua (episódio que toca buraco de coleta sai) e infla o placar que decide o "sugiro".
- **Não sei:** se a hora que a Binance põe no ponto de 5 min é o começo ou o fim do intervalo. Se for o começo, o ponto do próprio candle só é publicado segundos depois do fechamento, e um "sugiro" ao vivo não o teria.
- **Para fechar:** o gravador passa a anotar a hora de chegada nas séries de 5 min (73.1), e a sombra só usa ponto recebido antes do instante em que a linha do candle foi gravada. Ponto repreenchido não vale; o caso fica sem variável e sai pela regra. Isso muda arquivo travado, então o hash muda: por isso peço não commitar o atual.

### 70.2 IMPORTANTE (segura): o hash não cobre tudo de que a sombra depende
- Ficam fora: o arquivo da regra do leitor (os estados da curva são variáveis da sombra), os parâmetros do leitor, a função que monta a linha gravada e o script que junta os derivativos e calcula o placar.
- **Cenário:** muda-se a conta de um estado do leitor; as linhas gravadas antes e depois passam a medir coisas diferentes sob a mesma "versão 1".
- **Para fechar:** incluir esses arquivos no arquivo de hash. Onde um deles muda por outros motivos, separar o trecho da sombra num arquivo próprio.

### Detalhes
- **70.3** O instante de início só pode ser posterior ao gravador de derivativos já gravando com hora de chegada.
- **70.4** O placar privado é recalculado por alguém, à mão, todo dia. Olhar não é proibido; a vitória só vale nos pontos fixos, e isso já está no código.
- **70.5** Nunca rodou com dado real. Os primeiros dias devem ser lidos como teste do encanamento.

## 2. Mapa estimado (#74): falta uma linha

- **O que passa:** suposições fixadas antes de qualquer dado, função com teste em dado inventado, nada na tela, rótulo "estimado" e "futuros" sempre, e o resumo diz os limites (exagera, só uma bolsa, não conhece posição antiga, não sabe se parece com o do site).
- **74.1 IMPORTANTE (segura o commit do hash):** o hash cobre só as suposições, não o código que as transforma em mapa. Mesma falha que apontei no leitor. Acrescentar a linha do código.

### Critério da conferência do mapa (o que dependia de mim; vale antes de qualquer dado passar por ele)
1. **Unidade:** passagem. O mapa é calculado e congelado num instante; contam as faixas que o preço dos futuros atravessa nas 24 horas seguintes. Passagens da mesma faixa no mesmo dia contam uma vez.
2. **Comparação:** faixa marcada contra faixa não marcada, **à mesma distância do preço no instante do congelamento** e do mesmo lado. Sem isso o mapa ganha só por marcar perto do preço.
3. **Medida:** liquidação gravada durante a passagem (amostra). Diferença entre marcadas e não marcadas, com intervalo por reamostragem de dias inteiros.
4. **Vitória:** intervalo de 99% acima de zero, nos dois lados separados não pior, em pontos fixos de 200, 400 e 800 passagens de faixa marcada, nunca com menos de 30 dias. Sem vitória aos 800: "não passou", fora da tela.
5. **Exclusão:** passagem que toca buraco do fluxo sai e é contada.
6. **O que a vitória prova:** associação com uma amostra enviesada (a maior liquidação de cada segundo), não que o mapa está certo. O rótulo "estimado" não sai nunca. Passar aqui só dá direito a entrar na sombra como variável, em versão nova.

## 3. Gravador de derivativos (#73): pronta

- Só leitura, sem chave, sem custo; dados fora do git. Teto próprio bem abaixo do limite, pausa em disco, sem rajada depois de dormir. Buraco do fluxo marcado. O README diz que liquidação é amostra e que é outro mercado.
- **73.1 IMPORTANTE (para a #70):** anotar a hora de chegada nas séries de 5 min, como campo novo no fim da linha. Melhor entrar antes do launchd, para não reiniciar duas vezes.
- **73.2 DETALHE:** ao pôr no launchd, matar antes o processo iniciado à mão (o Tick avisa).
- **73.3 DETALHE:** é outro servidor da Binance, com contador próprio; o banimento é por IP e atinge os outros gravadores. Declarado. Termos não lidos.
- **73.4 DETALHE:** as estatísticas de 5 min não devolvem o peso gasto (declarado como não verificado).

## 4. Leitor: #71 e #72

- **#71 pronta.** A frase da curva é só a lista por tempo gráfico; a marca de concordância saiu e o teste a reprova. O 61.2 também foi resolvido (a frase de liquidez diz o tamanho do candle).
- **71.1 IMPORTANTE (registro, fato):** o leitor foi ligado antes de a marca sair. **A primeira linha do registro de hoje traz a marca de concordância**; da segunda em diante não. Foi uma frase, em um candle de 5 min. Fica registrado porque "nenhuma frase com a forma bloqueada" não é mais verdade.
- **71.2 IMPORTANTE (pendente, meu R1):** o leitor foi ligado sem o hash do arquivo da regra no arquivo de hash. Testemunha datada de agora: `230e0c4abdc23ad80531e65793ab7b85c9d09f09e9a7268e57c33b51b1005671  indicators/src/reader.ts`. Acrescentar essa linha a `m7-1-limiares.sha256`.
- **71.3 DETALHE:** os três tempos são escolha do Pavio; o Cauan não disse quais.
- **#72 parada.** O bloco feito com níveis de candle fica desligado por chave própria. Concordo em esperar a segunda leva. No painel fica em andamento, não concluída.

## 5. #68 pesquisa de acontecimentos: pronta

- Separa fato de suposição, testou cada fonte, e corta sozinha o que proíbe coleta ou exige aviso na tela. Nenhum pedido à Binance.
- Condições para virar tela (M7.1c), quando for:
  - **Lista fechada do que conta e janela em minutos, travadas com hash antes.** Medir antes quantas vezes um item da lista cai perto de um candle qualquer; esse número fica ao lado.
  - **A frase põe os dois fatos lado a lado** (o volume e o acontecimento, com fonte e hora), sem "por causa de". O nome "influência externa" continua afirmando causa mesmo com acontecimento achado; se o Cauan quer o nome, é decisão dele.
  - **Só agenda conhecida antes.** Manchete fica fora: sai depois do movimento e o explica.
  - Termos do calendário do Fed não lidos (o Tick diz); ler antes de usar.

## 6. #53: encerrada sem fechar o risco

Aceito o encerramento porque não há mais nada a fazer sem os candles pedidos. O estado verdadeiro é o que a nota diz: índice e dólar iguais; bitcoin compatível, com a virada do dia inferida. O risco continua aberto no Roadmap, a D55 se apoia nessa inferência, e a tarefa reabre se os candles chegarem.

---

## Para commitar, por nome

**Pode já:**
- `harness/tools/derivatives/`: `deriv.py`, `test_deriv.py`, `README.md`
- `.gitignore`
- `web/scripts/reader-log.mjs` (o gancho da sombra não lê nada do que grava e só age com a chave ligada)
- `harness/rounds/r4/`: `pavio.md` (o número que apontei saiu), `acontecimentos-tick.md`, `consolidado.md`, `sombra-lupa.md`, `revisao-lupa-2.md`
- `harness/rounds/r3/revisao-lupa-m71.md`

**Depois de acrescentar uma linha:** `harness/rounds/m7-1-limiares.sha256` (71.2); `harness/rounds/m7-3-mapa.sha256` e `harness/rounds/m7-3-mapa-estimado.md` (74.1).

**Só depois da correção da #70, com hash novo:** `harness/rounds/m7-2-sombra.sha256` e `harness/rounds/m7-2-sombra.md`. Enquanto isso a chave da sombra fica desligada.

**Nunca:** `indicators/`, dados gravados.
