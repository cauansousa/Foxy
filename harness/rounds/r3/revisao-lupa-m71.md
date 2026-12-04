# Revisão Lupa (#64): M7.1 leitor, primeira entrega: #60, #61, #62 e #63

Lupa, 04/dez/2026. Só este arquivo foi escrito. Sem regra, sem limiar, sem parâmetro do leitor, sem valor do Profit. Não parei nem reiniciei nenhum serviço.

## Vereditos

| Tarefa | Veredito |
|---|---|
| #60 dados: ordem fantasma, totais perto do preço, coluna fechada (Tick) | **Pronta.** Falta reiniciar o gravador (60.1). |
| #61 regra do leitor (Pavio) | **Pronta, com o leitor desligado.** Duas condições para ligar (abaixo). |
| #62 tela e repasse do livro (Viga) | **Pronta.** |
| #63 registro sempre ligado (Viga) | **Pronta.** As três condições que pus foram cumpridas. |

## Antes de ligar o leitor (ordem)

1. **Reiniciar o gravador do livro.** Fato: o processo no ar começou antes da última mudança do arquivo, então a correção da ordem fantasma **ainda não está valendo**. O "fantasmas: 0" do resumo hoje não quer dizer nada: as conferências gravadas pelo código antigo não contam fantasma.
2. **Commitar e enviar ao remoto** `harness/rounds/m7-1-limiares.sha256`. Conferi: os dois hashes do arquivo batem com os arquivos privados de hoje.
3. Só então trocar a chave. O registro reinicia sozinho quando a chave muda.

## O que eu rodei (fato)

- `harness/tools/orderbook`: 24 testes passam. `web`: 310 passam, `tsc` limpo, build e `check-dist` aprovados. `indicators`: 487 passam e as 2 falhas esperadas; `tsc` limpo.
- Li a regra privada inteira, a cola, o teste de frases, o script do registro e o guarda de pedidos.
- Uma foto pública do livro (peso 50, a mesma da conferência): os mil níveis de cada lado alcançaram bem mais que a distância usada nos totais. Uma leitura só; em livro muito denso o alcance encolhe.
- Processos: os cinco coletores e o registro estão no ar.
- Vazamento: procurei nomes de estado, textos de frase, limiares, parâmetros, corretora e caminho pessoal nos arquivos versionáveis.

Não rodei: a tela. **Ninguém viu o leitor real na tela nem o módulo real com dado real do livro**; a chave está desligada, como deve.

---

## #60 dados: pronta

- **M8 fechado no código.** A conferência agora conta o nível que o livro local tem e a foto não traz, dentro do alcance da foto e sem evento posterior, e conserta pela própria foto, sem pedido novo. Há teste para fantasma, para nível fora do alcance e para nível posto depois da foto.
- **Totais perto do preço:** distância fixa, igual dos dois lados, escolhida porque cabe por construção no trecho que o gravador garante, com a medição escrita. Janela em que não cabe fica fora e a cobertura cai; não cabendo em nenhuma, o campo vem vazio.
- **Coluna fechada não muda:** virou teste (ao vivo, com buraco, troca de arquivo e servidor reiniciado), e o teste achou um defeito real, corrigido.
- **60.1 IMPORTANTE (operacional):** reiniciar o gravador, acima.
- **60.2 DETALHE:** a faixa que só passou a ser vista (meu M2 antigo) e o laço da conferência não têm teste próprio. Declarado pelo Tick.
- **60.3 DETALHE:** o conserto vale dali em diante; a hora anterior a uma conferência com divergente fica suspeita. O README diz. O leitor não sabe disso: uma frase de liquidez dessa hora sai normal.
- **60.4 DETALHE (julgamento meu):** a distância dos totais está em arquivo público. É parâmetro de dado, com justificativa de dado, e aparece na frase. Não trato como regra privada. Se mudar, o hash dos limiares não muda: registrar como versão nova do leitor mesmo assim.

## #61 regra do leitor: pronta, desligada

### O que passa (meus pontos da rodada 4)
- **(a)** uma frase por bloco, nenhuma junta blocos (teste). Liquidez com os dois números lado a lado, sem comparar. Lista de palavras ampliada, com teste de que a trava reprova de fato. Sem cor (a web tem um estilo só).
- **(b)** janela finita, sem memória; 150 e 500 candles dão o mesmo; no 5 min a hora é montada da própria página ou vem do horário recebido, e faltando hora o bloco diz que não há dado.
- **(c)** só os dois totais; nenhuma maior faixa, nenhuma parede.
- **(d)** o título do terceiro bloco é "volume" e a frase é só o número, com a quantidade de dias dita. Nenhuma etiqueta de causa.
- **(e)** limiares gerados por regra fixa de um período antigo, que não toca o trecho final. Hash conferido. Chave desligada até o hash estar no remoto, e há teste de que desligado nada sai.

### Achados (não seguram)
- **61.1 IMPORTANTE (registro): a contagem de versões é 2, e eu aceito.** A primeira foi descartada antes de qualquer frase, por defeito de lógica visto nos números gerados, não em frase nem em resultado de preço. Está escrito no arquivo de hash, com o hash da versão descartada. É o tipo de troca que a regra permite; o que importa é estar contada.
- **61.2 IMPORTANTE: no gráfico de 5 min a liquidez é a média de 5 minutos, e a frase diz só "do candle".** Eu tinha pedido tempo gráfico fixo e dito. Cenário: a curva é de 60 min, a liquidez é de 5, na mesma tela, e uma ordem breve pesa doze vezes mais no total de 5 min. Dizer o tamanho do candle na frase resolve; é mudança de texto, não de limiar.
- **61.3 DETALHE:** no 5 min a frase de volume fala da "última hora fechada" sem dizer qual; pode ter quase uma hora.
- **61.4 DETALHE:** o período usado para os limiares fica gasto para qualquer medição futura do M7.2.
- **61.5 DETALHE:** as frequências que o Pavio anotou mostram que dois dos estados aparecem cerca de um terço do tempo cada. "Acelerando" é comum por construção; vale o Cauan saber ao ler.

## #62 tela: pronta

- A web não conhece nome de bloco nem de estado: mostra título e texto como chegam, um estilo só, uma linha por bloco.
- O módulo só recebe coluna final (candle fechado na série e marcada como fechada pelo gravador); nunca o candle em formação nem o livro de agora. Teste de 150 contra 500 candles com módulo falso.
- **62.1 DETALHE:** a página passou a pedir as horas uma vez por hora em vez de uma vez por dia. Peso desprezível, mas é pedido a mais pela tela; o critério (9) reescrito deve dizer isso.
- **62.2 DETALHE:** o livro é consultado para o módulo mesmo com o desenho desligado. Só servidor local.
- **62.3** Vista só com módulo inventado. 60 min e celular sem teste.

## #63 registro: pronta

- **Orçamento:** peso lido antes de cada pedido, no mesmo servidor e pelo mesmo cabeçalho dos gravadores; pausa em disco; reinício retoma do último candle lido. Segui os caminhos de falha: reinício em laço custa poucos pedidos por partida, sem rajada.
- **Mesmo dado da tela:** mesmo código de execução e mesmo módulo, só candle fechado, versão e hash dos limiares em cada linha. Buraco vira linha própria, nunca preenchido.
- **Nome honesto:** o arquivo e o script dizem "o que o leitor diria, não o que o Cauan viu".
- **63.1 IMPORTANTE (fato): "sempre ligado" vale enquanto o Mac está acordado.** Ontem o registro marcou um buraco de 40 candles de 5 min, no mesmo intervalo em que o gravador do livro ficou mais de três horas parado. Os buracos estão marcados, como devem; o M7.2 precisa contar com eles.
- **63.2 DETALHE:** o registro espera um minuto pela coluna final do livro e grava sem ela se não chegar. Se ela chegar depois, a tela mostra os totais e o registro ficou com "sem livro". O campo que diz se a coluna estava presente deixa isso visível.
- **63.3 DETALHE:** dias seguidos, Mac dormindo de propósito e recusa real da Binance não foram exercitados. Declarado.

---

## Para commitar, por nome

**Pode já:**
- `harness/rounds/m7-1-limiares.sha256` (este primeiro, e enviado ao remoto)
- `harness/tools/orderbook/`: `book.py`, `README.md`, `test_book.py`, `test_serve.py`
- `harness/autostart.sh`
- `harness/rounds/vtx-paridade-d54.md` (o corte do 53.1 foi feito; conferi)
- `web/README.md`, `web/build/requestGuard.ts`, `web/build/requestGuard.test.ts`, `web/scripts/reader-log.mjs`
- `web/src/chart/`: `ChartPage.tsx`, `OverlayPanel.tsx`, `chart.css`, `daily.ts`, `daily.test.ts`, `liquidityPlan.test.ts`, `useLiquidity.ts`, `useOverlay.ts`
- `web/src/liquidity/`: `index.ts`, `liquidity.test.ts`, `parse.ts`, `poller.ts`, `types.ts`
- `web/src/marketdata/`: `binance.ts`, `index.ts`
- `web/src/overlay/`: `book.ts`, `record.ts`, `contract.ts`, `fake.ts`, `index.ts`, `run.ts`, `run.test.ts`
- `harness/rounds/r3/revisao-lupa-m71.md`, `harness/rounds/r3/revisao-lupa-d54-d55.md`
- De `harness/rounds/r4/`, os que eu li: `pedido.md`, `tick.md`, `viga.md`, `plano-bussola.md`, `revisao-lupa.md`. Eles dizem o que o leitor descreve, não como decide.

**Com um corte antes:** `harness/rounds/r4/pavio.md` traz um número proposto para a regra de parede da segunda leva. É proposta, não regra adotada, mas é o tipo de número que a D36 manda deixar fora: tirar o número.

**Não li, não libero:** os outros arquivos de `harness/rounds/r4/`.

**Nunca:** `indicators/` (regra, limiares, parâmetros, registro do leitor), dado gravado.

---

## Registro de 04/dez/2026: hash no remoto é o da versão 3, não o da versão 2 que eu revisei

**Conferido (fato):**
- O commit `54deb9b` contém só `harness/rounds/m7-1-limiares.sha256` e está no remoto (`origin/harness-m1-m4a`).
- Os dois hashes do arquivo commitado batem com os arquivos privados de agora (limiares e parâmetros). O hash dos parâmetros é o mesmo da versão 2: os parâmetros não mudaram.
- **Nenhuma frase saiu antes.** A chave do leitor continua desligada no módulo, e o registro do leitor tem só duas linhas, as duas de buraco de ontem; nenhuma linha com bloco.
- O gravador do livro foi reiniciado depois da correção da ordem fantasma (processo de hoje, posterior ao arquivo). A condição 1 da minha lista está cumprida.
- `indicators`: 493 testes passam e as 2 falhas esperadas; `tsc` limpo.
- Contagem de versões: 3, escrita no arquivo de hash com os hashes das duas anteriores.

**O que isso muda na minha revisão:** a #61 que eu aprovei era a versão 2 (curva de 60 min, três blocos). O que está travado agora é outra coisa: curva em três tempos gráficos (#71) e um bloco novo de níveis em sequência (#72). **Essas duas não estão revisadas por mim**; li só o bastante para os achados abaixo.

### Achados

**R1 IMPORTANTE (falha minha na primeira revisão): o hash não cobre o arquivo da regra.** Ele trava limiares e parâmetros. O arquivo que diz como os estados são calculados, quais tempos entram e quais textos saem fica fora. Fato: esse arquivo foi alterado segundos antes do commit do hash, e nada no repositório prova que não será alterado depois. Cenário: muda-se a conta mantendo os limiares, o hash continua batendo, e a "versão 3" passa a ser outra coisa sem contagem nova. Para fechar: acrescentar o hash do arquivo da regra ao arquivo de hash, antes de ligar. Deixo aqui o valor de agora, como testemunha datada (é hash de arquivo privado, não revela nada):
`7a80e84b33747de42551b9b6825f74820bd76364790de2fa3c8121ec10aaa958  indicators/src/reader.ts`

**R2 BLOQUEIA ligar a versão 3 como está: a frase da curva termina com uma enumeração de "mesma direção".** É a marca de concordância que bloqueei em `harness/rounds/r4/sombra-lupa.md`, com outro nome. O próprio Pavio mediu que dois tempos na mesma direção é o caso comum no período antigo, e os três tempos são montados das mesmas horas. A lista dos estados por tempo gráfico já mostra a concordância; a enumeração no fim a destaca. Tirar esse trecho é mudança de texto, não de limiar; com o R1 resolvido, o hash da regra muda e isso fica registrado.

**R3 ok, a confirmar na revisão da #72:** o bloco de níveis em sequência saiu sem "se", sem parede e sem verbo de movimento, na forma que eu disse aceitar. Ressalva: um dos níveis vem do indicador ainda não conferido no bitcoin (#53).

**R4 DETALHE:** a escolha dos três tempos gráficos é do Pavio; o Cauan não disse quais. Vale constar na pergunta a ele.

### Ordem para ligar, atualizada
1. Gravador reiniciado: feito.
2. Hash dos limiares no remoto: feito (versão 3).
3. Falta: #71 e #72 revisadas, o trecho de "mesma direção" fora (R2) e o hash do arquivo da regra commitado (R1).
4. Só então a chave.
