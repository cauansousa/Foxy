# M7.1c: fontes de acontecimentos públicos (Tick, 04/dez/2026)

Só pesquisa. FATO = pedi a fonte hoje ou li a página oficial. SUPOSIÇÃO = não conferi.

## Resumo
- Agenda econômica marcada dá para casar com o candle sem modelo de linguagem: a hora é conhecida antes e é exata.
- Manchete não dá para casar com segurança: a hora é a da publicação, não a do fato, e escolher "qual manchete" entre dezenas exige julgamento.
- Recomendo começar só com a agenda oficial dos EUA. Manchetes ficam para depois, se o Cauan quiser.

## Agenda econômica

| Fonte | O que testei | Hora | Termos | Veredito |
|---|---|---|---|---|
| Calendário do Fed (`federalreserve.gov/json/calendar.json`) | FATO: respondeu sem chave; 2.622 itens, 135 do FOMC (decisão 09/dez 14:00, coletiva 14:30, ata 30/dez) | FATO: dia e hora no fuso de Nova York, em texto ("2:00 p.m.") | SUPOSIÇÃO: obra do governo dos EUA, uso livre; não li a página de termos | Usar |
| Agenda do BLS (emprego, inflação) | FATO: o arquivo de agenda recusou o pedido automático (403, "bot activity prohibited") | SUPOSIÇÃO: 08:30 de Nova York, fixo | FATO: robô fora da política deles é proibido | Não buscar por robô; lista anual digitada à mão |
| Agenda do BEA (PIB, PCE) | FATO: a página abriu; não há arquivo de dados, só HTML | SUPOSIÇÃO: 08:30 de Nova York | Não li | Lista anual à mão, junto com a do BLS |
| FRED (St. Louis Fed) | FATO: exige chave gratuita com cadastro | SUPOSIÇÃO: só a data, sem hora | FATO: os termos obrigam um aviso visível na tela ("uses the FRED API but is not endorsed...") | Cortar: conflita com "sem texto de aviso" |
| Forex Factory (JSON da semana) | FATO: respondeu sem chave; 106 itens, com hora e fuso, impacto e previsão; hoje traz o emprego dos EUA às 08:30 | FATO: hora com fuso, pronta para casar | FATO: os termos proíbem copiar o calendário sem autorização escrita | Não usar sem o Cauan aceitar o risco |

## Manchetes

| Fonte | O que testei | Hora | Termos | Veredito |
|---|---|---|---|---|
| GDELT (API DOC 2.0) | FATO: respondeu sem chave; busca por palavra, vários idiomas | FATO: a hora é a de quando o GDELT viu a matéria, em passos de 15 min; não é a hora do fato | FATO: uso livre e sem custo, com citação; pedem no máximo 1 pedido a cada 5 s | Única fonte de manchete com termos limpos |
| Comunicados do Fed e da SEC (RSS) | FATO: os dois responderam; SEC traz hora com fuso; no do Fed não achei a hora do item | Hora de publicação do comunicado | SUPOSIÇÃO: uso livre (governo dos EUA) | Usar se entrar manchete |
| Cointelegraph (RSS) | FATO: respondeu, 30 itens com hora UTC | Hora de publicação da matéria, minutos a horas depois do fato | FATO: os termos proíbem coleta automática sem autorização | Cortar |
| CoinDesk (RSS) | FATO: recusou (429) | não vi | não li | Cortar |
| CryptoCompare / CoinDesk Data | FATO: exige chave | não vi | não li | Cortar |
| CryptoPanic | FATO: bloqueou o pedido (403) | não vi | não li | Cortar |

## A hora é confiável?
- Agenda marcada: sim. O número sai no minuto marcado, e a reação do preço cai no candle de 5 min que contém esse minuto.
- Manchete: não. A matéria sai depois do movimento, muitas vezes explicando o próprio movimento ("bitcoin cai..."). Casar por hora acha a consequência e a chama de causa.

## Casar com o candle sem modelo de linguagem
- Agenda: regra simples e fixa. O acontecimento marcado cai dentro do candle de volume fora do normal, ou até N minutos antes. N é limiar e vai para `indicators/` com hash, como os outros.
- A agenda precisa de uma lista fechada do que conta (por exemplo: decisão e ata do FOMC, emprego, inflação, PIB). Sem lista, quase todo candle tem algum item por perto: o Fed sozinho tem 2.622 itens, a maioria discursos.
- Manchete: dá para contar matérias por janela de 15 min no GDELT, mas escolher uma e mostrá-la como "o acontecimento" sem modelo de linguagem é sorteio.

## Atraso e custo em pedidos
- Agenda: zero atraso (é conhecida antes). Um pedido por dia ao Fed; as listas à mão não pedem nada. Nenhum pedido à Binance.
- GDELT: atraso de 15 min ou mais. Um pedido só quando o volume sair do normal; fica longe do limite de 1 a cada 5 s. Nenhum pedido à Binance.
- O registro do que foi mostrado (#63) teria de gravar também o acontecimento, a fonte e a hora da busca.

## O que cortar
- Toda fonte que proíbe coleta ou exige aviso na tela: Forex Factory, Cointelegraph, FRED, busca automática no BLS.
- Manchetes na primeira versão.
- Acontecimento não marcado (ataque a corretora, fala inesperada, decisão judicial): nenhuma fonte gratuita entrega a hora do fato. Nesses casos o leitor mostra só "volume fora do normal".

## Riscos para a Lupa
- "Influência externa" só com agenda aparece poucas vezes por mês. É o comportamento certo, mas o Cauan pode esperar mais.
- Coincidência: com janela larga ou lista longa, acha-se acontecimento para qualquer candle. Lista e N travados antes de olhar resultado.
- A lista à mão do BLS e do BEA precisa ser refeita todo ano e pode mudar (paralisação do governo adia divulgação). Sem conferência automática, a hora pode ficar errada.
- Horário de verão dos EUA: a conversão de Nova York para UTC muda duas vezes por ano; precisa de teste.
- Não testado: nenhuma dessas fontes por dias seguidos; só um pedido a cada uma, hoje.
