# DESIGN (#94): revisão do layout novo do /grafico (#92 e #93)

Lupa, 07/dez/2026. Só este arquivo foi escrito. Sem fórmula, sem valor do Profit, sem frase nem número saído do módulo.

## Vereditos

| Tarefa | Veredito |
|---|---|
| #92 auditoria (Viga) | **Pronta.** O diagnóstico confere com o que eu vi nos prints de antes e depois. |
| #93 layout novo (Viga) | **Não pronta, por dois pontos pequenos (94.1 e 94.2).** O resto do layout passa e é melhora clara. |

A tela do mapa (#90) divide arquivos com a #93, mas **não foi revista aqui**. Ver "Para commitar".

## O que eu conferi (fato)
- `web`: 326 testes passam, `tsc` limpo, build padrão conclui e o `check-dist` aprova. Procurei no pacote gerado e a visão do mapa não entra nele.
- Li a mudança inteira da página, dos quatro painéis, do resumo e do painel recolhível.
- Olhei os dois prints "depois" da Viga (390 e 1280 px). **Não abri a tela eu mesma**, não testei toque, 60 min nem os estados de falha no layout novo. A Viga também não: está escrito na auditoria.
- Nenhum arquivo versionável novo traz saída do módulo. Os prints com dado real ficaram fora do repositório.

## O que passa
- O gráfico manda: no celular ocupa a maior parte da primeira tela, e no Mac a página não rola.
- Preço atual em destaque, com o tempo para o candle fechar.
- Painéis recolhidos, com o que ficou aberto lembrado. Painel fechado não é montado, mas os dados continuam sendo buscados pela página, então abrir é imediato.
- A hora da leitura aparece uma vez, não dez.
- "Níveis" deixou de ter três significados.
- Sem texto de aviso novo. Aviso de fonte fora do ar e de candle faltando continuam fora dos painéis, sempre à vista.
- A frase do leitor no resumo é a do módulo, inteira, um bloco só, sem cor por estado.
- A web continua sem saber como nada é calculado; nada de `indicators/` no build.

## 94.1 IMPORTANTE (segura só este pedaço do resumo): "ordem parada mais próxima acima e abaixo" no topo da tela
- **O que é:** a web percorre o livro de agora e escolhe, de cada lado, a faixa mais perto do preço que alcança o piso. Mostra preço, distância em % e quantidade, na segunda linha mais nobre da tela, logo abaixo da frase da curva.
- **Cenário 1:** com o piso padrão, a faixa mais perto que o alcança está quase sempre colada no preço e troca a cada segundo. No print da própria Viga as duas estão a pouco mais de um décimo de ponto percentual. É ruído no lugar de destaque.
- **Cenário 2:** ordem grande posta e retirada em segundos aparece ali como nível, com distância. É o mesmo caso que bloqueei na rodada 4 ("maior faixa de cada lado"): sem permanência, isso não vira frase nem destaque.
- **Cenário 3:** o Cauan disse na rodada 6 que a liquidez que ele lê não é o livro. O resumo promove a "liquidez" o dado que ele disse que não é.
- **Sobre a pergunta da Viga:** sim, fere "a web não classifica". Filtrar por piso e escolher a mais perto é uma regra de escolha, mesmo simples. Pintar o livro inteiro não é; destacar duas faixas é.
- **Para fechar:** tirar do resumo. O dado continua no gráfico e no painel do livro. Quando o mapa entrar, esse lugar só recebe as zonas da definição única que a conferência julga (condição C3 de `harness/rounds/r6/criterio-lupa.md`), vindas prontas pelo contrato, nunca conta da web.

## 94.2 IMPORTANTE (segura): estado de falha some quando o painel está fechado
- **Onde:** os estados do indicador (não instalado, falhou ao carregar, falhou ao calcular, aquecendo, série incompleta), do livro (servidor não respondeu, sem livro recente) e do volume (servidor não respondeu, atrasado) são escritos **dentro** dos painéis, que agora nascem fechados.
- **Cenário:** o indicador falha ao calcular. O painel "Leitura" está fechado e a dica dele fica vazia; a frase some do resumo; as linhas somem do gráfico. Ele vê um gráfico limpo e lê "sem sinal agora". Mesmo caso com o livro: servidor parado, a dica continua dizendo o piso e o botão da camada continua aceso.
- **Para fechar:** a dica da linha fechada mostra o estado quando há um (o texto já existe; é só levá-lo para a dica). Não é aviso novo: é o estado que a tela já mostrava.

## Outros (não seguram)
- **94.3 IMPORTANTE para o uso no celular:** as linhas ficaram sem nome sobre o gráfico, o que é certo, mas tocar no candle mostra só o nome das marcas. Para saber qual linha é qual ele tem de abrir "Linhas do gráfico" e casar o preço de cabeça. Sugestão: ao tocar, o canto mostra também o nome da linha mais próxima do preço apontado.
- **94.4 Detalhe, vira importante com o mapa:** "Binance · spot" saiu do topo e foi para um painel fechado. Com o botão Candles / Mapa, uma visão é spot e a outra é futuros, e o topo não diz qual. Uma palavra ao lado do ativo resolve (é a condição C6 do mapa).
- **94.5 Detalhe:** o volume no canto do gráfico perdeu a unidade.
- **94.6 Detalhe:** "Linhas" e "Marcas" desligadas ficam gravadas no aparelho. Se ele desligar e esquecer, o indicador some até religar. O botão mostra o estado; nos prints não consegui ver a diferença entre ligado e desligado, porque todos estavam ligados. Conferir o contraste.
- **94.7 Detalhe:** o eixo de preço usa ponto decimal e o resto da tela usa vírgula. Já era assim.

## Não testado por ninguém
Celular de verdade; 60 min; estados de atraso e de falha no layout novo; girar o celular; leitor de tela; arrastar na vertical dentro do gráfico (continua mexendo no preço em vez de rolar a página).

## Para commitar
- **Pode já, por nome:** `harness/rounds/design/auditoria-viga.md` e `harness/rounds/design/revisao-lupa.md`.
- **Depois de 94.1 e 94.2:** `web/src/chart/ChartPage.tsx`, `CandleChart.tsx`, `LevelsPanel.tsx`, `LiquidityPanel.tsx`, `OverlayPanel.tsx`, `VolumePanel.tsx`, `chart.css`, `Fold.tsx`, e o trecho do layout em `web/README.md`. `summary.ts` e `summary.test.ts` só se o pedaço do 94.1 ficar em algum lugar; se sair, saem juntos.
- **Atenção:** `ChartPage.tsx` importa a visão do mapa (#90). Sem os arquivos dela (`HeatView.tsx`, `useHeat.ts`, `src/heat/`, `build/heatFiles.ts` e o teste, mais as mudanças em `vite.config.ts` e `vite-env.d.ts`) o build quebra. Ou vai tudo junto depois da revisão da #90, ou a Viga separa. Fato: no build de hoje a visão do mapa não entra no pacote.
- Nada de `indicators/` e nenhum print com dado real.
