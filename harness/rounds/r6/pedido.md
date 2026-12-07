# Rodada 6: mapa de liquidações vira a prioridade do M7.3 (07/dez)

## De onde vem
O Cauan respondeu a pergunta da liquidez: o que ele lê é o mapa de calor de LIQUIDAÇÕES (referência em harness/rounds/r4/referencia-coinglass-heatmap.md), não o livro de ofertas. Isso corrige a leitura da D35/D44. O livro e o perfil de volume continuam na tela como estão; a prioridade passa a ser o mapa.
Plano proposto pelo Claude Code, ajustado aqui pela Bússola. Uso só do Cauan (D3), gasto zero (D16), método e parâmetros fora do git (D36), sem texto de aviso na tela; o rótulo "estimado" não é aviso, é o nome do dado.

## O que o Cauan consegue fazer ao final (primeira entrega)
Abrir a Foxy e ver, no bitcoin, um mapa tempo x preço das liquidações estimadas: comprados abaixo do preço, vendidos acima, em duas cores, com intensidade; trocar a janela; cortar o fraco com um piso; e ler ao lado o acumulado de cada lado e os níveis mais fortes acima e abaixo com a distância. Rótulo "estimado · futuros · Binance".

## Fatias
- **A. Mapa só da Binance** (Pavio + Tick + Viga): primeira entrega.
- **B. Mapa agregado com Bybit e OKX** (Tick grava já; entra na tela depois da A, com o rótulo dizendo quais bolsas).
- **C. Conferência** (Lupa define antes; Pavio implementa): o preço varreu onde o mapa dizia? Roda desde o primeiro dia, só em dado futuro.

## Tarefas
1. **Pavio (#74, reaberta):** mapa estimado a partir dos contratos em aberto. O método do Claude Code (aumento de contratos num preço vira posições novas em alavancagens comuns; posições somem quando o preço varre) é comparado com o que já está travado no hash de 04/dez. Qualquer diferença é VERSÃO NOVA com hash novo, antes de dado real. Saída no contrato que a Viga pedir (coluna de tempo x faixa de preço x lado x intensidade).
2. **Tick:** contratos em aberto de Bybit e OKX (públicos, grátis, só leitura), cada bolsa com seu próprio limite de pedidos; repreencher o histórico que cada API der; liquidações reais continuam gravando para a conferência. Dizer até onde dá para repreencher (define quais janelas existem no primeiro dia).
3. **Viga:** tela do mapa, com a identidade visual da Foxy, sem copiar marca nem visual da referência. Mapa e regra entram pelo contrato genérico; nada do método em web/.
4. **Lupa:** critério de julgamento antes de qualquer resultado, e crítica deste plano.

## Corte de escopo da tela (proposta da Bússola)
- **Dentro da primeira entrega:** mapa tempo x preço; duas cores (comprados abaixo, vendidos acima); intensidade relativa à janela; piso de intensidade; janelas 24 h, 3 d e 7 d (30 d só se o repreenchimento sustentar); preço atual; painel lateral com acumulado de cada lado e os níveis mais fortes acima e abaixo com distância em % ; zona some quando o preço varre.
- **Fora da primeira entrega:** as lentes alternativas, a caixa que soma, vários períodos lado a lado, confluência entre janelas, janelas de 90 d a 1 ano, teto de intensidade, outras moedas.
- **Fora sempre, até passar na régua:** qualquer frase, % ou "sugiro" construído em cima do mapa.

## Pontos para a Lupa resolver
- **Conflito com a régua de 04/dez.** Lá ficou: o mapa só vai para a tela depois de passar na conferência, nunca antes de 30 dias. Agora o Cauan disse que é exatamente este o dado que ele lê, e ele já lê a estimativa de um site. Posição da Bússola: o mapa vai para a tela agora, como dado estimado e rotulado; o que continua preso à conferência é tirar conclusão dele (frase, %, sugiro) e deixar de mostrar o resultado da conferência. Se a Lupa mantiver o bloqueio, os dois textos ficam no Roadmap e decide o Claude Code ou o Cauan.
- **Histórico em disco (jan/2022 a mai/2026).** Pode servir para desenhar o passado do mapa; não pode servir para escolher parâmetro. E não há liquidação real gravada antes de 04/dez, então conferência só em dado futuro.
- **O que a tela mostra sobre a própria qualidade:** proposta: uma linha "conferência: N zonas, resultado ainda sem amostra" até a amostra mínima; depois o número, bom ou ruim.
- **Comparação com a referência:** se o nosso mapa não se parecer com o do site, o Cauan vai notar. Não é critério de acerto (o site também estima), mas é risco de produto: dizer isso a ele antes.
- **Amostra das liquidações:** a Binance publica só parte das liquidações. O critério precisa funcionar com amostra, ou usar a varredura do preço como desfecho.

## Riscos de produto
- O mapa pode não ganhar de zonas ao acaso. Vai para o Cauan como está.
- Primeiro dia com mapa ralo: o método só conhece posições abertas depois de começar a acompanhar (ou do que der para repreencher).
- Preço dos futuros x preço do gráfico (spot): a tela precisa deixar claro qual é qual sem texto de aviso.
