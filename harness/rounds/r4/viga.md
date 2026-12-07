# Rodada 4: posição da Viga (tela e arquitetura do M7.1 leitor)
Recomendo: sair com curva + volume do candle + totais do livro acima/abaixo, no painel de leitura que já existe. Parede com permanência e oráculo ficam para a segunda leva.

## 1. Onde aparece e o que muda no contrato
- **Fato:** o contrato já carrega frases prontas com a hora do candle fechado, e a web descarta frase de candle em formação. Painel novo não precisa; só separo visualmente o leitor da estatística do dia, que hoje já ocupa 9 linhas.
- Mudança de saída: um campo opcional `block` em cada frase (texto do módulo, mostrado como vem), para agrupar uma linha por bloco. A web não conhece nomes de bloco nem de estado.

## 2. Como o módulo recebe livro, perfil e oráculo
- A entrada ganha campos opcionais de **dado cru**, cada um com sua hora: `book` (colunas por candle e livro "agora", no formato que a web já recebe do Tick) e, depois, `reference` (série hora/preço do oráculo). A web repassa sem ler; o que é parede, salto ou descolamento quem decide é o módulo.
- **Fato:** "volume do candle como múltiplo da média" sai dos candles, que o módulo já recebe. O perfil de volume não é necessário no M7.1; proponho não passar.
- **Fato:** a web não tem oráculo (o gráfico roda fora da carteira; a F4 mora em `harness/`). **Não sei** se a F4 segue gravando nem em que formato. Exigiria rota nova no servidor local do Tick; nada em `engine/`.

## 3. Mesma frase ao vivo e recarregando; página curta e longa
- O módulo continua função pura, sem relógio e sem memória. Para o livro isso exige três regras: (a) a frase usa só colunas de candle fechado, nunca o livro "agora", que não se reproduz ao recarregar; (b) a regra olha uma janela fixa de N candles e a web garante entregar pelo menos N (hoje guarda até 500 colunas); (c) o bloco de liquidez só é calculado quando a coluna do último candle fechado já chegou.
- **Fato:** essa coluna chega até 10 s depois do fechamento (intervalo da consulta). Sem a regra (c), a frase aparece sem livro e muda sozinha em seguida.
- **Suposição a testar:** que o servidor do Tick devolve a mesma coluna para um candle fechado em qualquer pedido posterior. Se ela ainda muda depois do fechamento, ao vivo e recarregado divergem.
- Teste na web, com dado inventado e módulo falso que dependa do livro: a mesma série cortada em 150 e em 500 candles dá as mesmas frases para o último candle.

## 4. Dado velho, bloco a bloco
- Velho é medido contra a hora do último candle fechado, não contra o relógio da máquina (mesmo critério do teste de relógio).
- Curva e volume dependem só dos candles; com série incompleta o indicador inteiro já suspende.
- Liquidez: sem coluna do último candle fechado, com buraco na janela ou cobertura baixa, o bloco não sai. Discordo de sumir sem nada: proponho uma linha de estado curta ("liquidez: sem livro para este candle"), senão ausência parece "nada a dizer". É estado, não aviso. Oráculo, quando existir, igual.

## 5. Esforço e corte
- Curva e volume do candle: pequeno, zero mudança na web. Liquidez (totais e maior faixa de cada lado): médio; na web é repassar o livro e a regra (c).
- Parede com permanência mínima e "salto sem livro por trás": médio a mais, e dependem de livro gravado sem buraco. Oráculo: grande, caminho de dado novo. **Cortaria os dois da primeira entrega.**
- **Suposição, não medi:** recalcular com 500 colunas do livro a cada atualização cabe na thread principal. Se não couber, recalculo só quando fecha candle ou chega coluna.

## 6. Risco de vazamento (D36)
- Limiares, nomes de estado e textos ficam em `indicators/`; em `web/` entram só nomes de campo de dado cru (`book`, `reference`, `block`). O plugin de build e o `check-dist` já barram o módulo.
- O teste que gera todas as frases e reprova palavra de recomendação é local (como no M3); CI verde não prova nada sobre ele. Na web, só módulo falso.
- Commitar o hash do arquivo de limiares, nunca o arquivo. Print de tela com frase real não entra no repo nem no painel.
- Risco novo: alguém escrever "influência externa" ou a lista de estados em `web/` para estilizar. Por isso o título do bloco vem do módulo.
