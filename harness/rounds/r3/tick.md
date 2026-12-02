# Rodada 3 — Tick (fontes de liquidez, M6)

Tudo abaixo é gratuito e sem chave. "Testado" = chamei hoje desta máquina. "Doc" = documentação oficial da Binance.

## O que cada fonte realmente mede

| Fonte | O que é | Ao vivo | Histórico gratuito | Mede de verdade |
|---|---|---|---|---|
| Livro spot BTCUSDT | Ordens paradas, por preço | REST até 5000 níveis por lado (testado; cobriu cerca de 2% para cada lado do preço). WS: topo 5/10/20 níveis ou fluxo de diferenças, a cada 1 s ou 100 ms (doc) | **Não existe** | Intenção de quem pôs a ordem. Pode ser retirada antes do preço chegar |
| Livro futuros BTCUSDT | Idem, no perpétuo | REST até 1000 níveis (testado; cobriu só cerca de 0,25% para cada lado). WS a cada 500 ou 100 ms (doc) | Só agregado: volume somado a 0,2%, 1%, 2%, 3%, 4% e 5% do preço, a cada ~30 s, desde jan/2023 (testado, arquivo de 29/nov) | Idem. O histórico não mostra em que preço está a parede, só o total por faixa |
| Liquidações forçadas (forceOrder) | Posições que JÁ foram liquidadas | WS, no máximo 1 por segundo: só a MAIOR liquidação de cada segundo (doc; mudou em abr/2026) | **Não existe.** A consulta REST foi desligada em 2021 (testado: 404) | Onde a liquidez já foi buscada, e por amostra. Não mostra onde estão as próximas |
| Open interest | Total de contratos abertos | REST (testado) | REST: só o último mês (testado: 40 dias atrás recusado). Arquivo diário de 5 em 5 min desde set/2020 (testado) | Quanto há de posição, sem dizer em que preço nem com que alavancagem |
| Funding | Taxa entre comprados e vendidos | REST e WS | Desde set/2019, 1000 registros por pedido (testado) | Para que lado o mercado está inclinado |
| Candles e negócios | Preço e volume | Já temos (M1) | Anos, em arquivo | Onde o preço já parou e voltou: topos, fundos, máxima e mínima do dia |

## Mapa de liquidação (heatmap)
- FATO: a Binance não publica posição, alavancagem nem preço de liquidação de ninguém. Não achei nenhum endpoint público com isso.
- Consequência: todo "mapa de liquidação" é ESTIMATIVA de terceiros, não dado da bolsa.
- SUPOSIÇÃO (não pesquisei os fornecedores nesta rodada): eles partem da variação do open interest e supõem uma distribuição de alavancagem; a API deles costuma ser paga.
- Dá para fazer a nossa própria estimativa com open interest + candles, a custo zero, mas ela é um modelo e tem que ser testada como qualquer outro.

## O que isso impõe à porcentagem
A % só é honesta se der para medir no passado "o nível existia às X horas; o preço foi buscar ou não". Isso separa as fontes em dois grupos:

1. **Testável já, com anos de dado:** níveis tirados de candles (máxima e mínima de dias anteriores, topos e fundos repetidos), mais open interest (desde 2020), funding (desde 2019) e profundidade agregada dos futuros (desde 2023).
2. **Não testável hoje:** parede do livro em preço exato e liquidações. Não há histórico gratuito. Só passa a ser testável depois que nós mesmos gravarmos.

Proposta:
- **Gravar desde já** livro (spot e futuros), liquidações e open interest, num coletor só leitura e gasto zero como o da F4. Cada dia sem gravar é um dia a menos de teste.
- **Primeira % sobre o grupo 1.** Desenhar o livro ao vivo no gráfico pode sair antes, mas sem % sobre ele até haver semanas gravadas.
- Mostrar ao lado da % o número de casos em que ela se apoia. Sem texto de aviso, só o número.
- Definição do evento ("buscar" = tocar o nível em até quantos candles, antes de quê) é do Pavio; sem ela fechada antes de olhar o resultado, a % não vale.

## Limites e riscos
- FATO (doc): limite por IP; depois de aviso ignorado, bloqueio de 2 minutos a 3 dias. Livro spot de 5000 níveis custa 250 de peso por pedido: é para pedir uma vez e manter pelo WS, não em laço.
- FATO: futuros é outro servidor e outro mercado que o do M1 (spot). O preço do perpétuo difere do spot; nível de um não cai no mesmo número no outro.
- FATO: 2% de alcance no spot e 0,25% nos futuros é o que os limites entregaram hoje. Liquidez mais longe que isso não aparece no livro gratuito.
- NÃO TESTADO: se o navegador consegue chamar os futuros direto (CORS e região), como fizemos com o spot no M1.
- NÃO VERIFICADO: termos de uso da API e dos dados da Binance. A página dos termos não abriu o texto. Continua valendo só para uso local do Cauan (D3).
- NÃO VERIFICADO: níveis e velocidade padrão dos fluxos de livro dos futuros (duas páginas da doc não carregaram).
- Só olhei a Binance. Outras bolsas têm livro e liquidações próprios; a liquidez de BTC não está toda numa só.
