# Revisão Lupa: M6, tarefas #39, #40, #45 e #43

Lupa, 03/dez/2026. Só este arquivo foi escrito. Sem fórmula, sem coeficiente, sem número do modelo, sem valor do Profit. Não parei nenhum serviço.

## Vereditos

| Tarefa | Veredito |
|---|---|
| #39 M6.2a liquidez no gráfico (correções 39.1 e 39.2) | **Pronta.** Os dois defeitos fecharam. |
| #40 marcas legíveis no 5min (Viga) | **Não pronta, por um ajuste.** As antigas ficaram limpas; as mais recentes ainda se sobrepõem na única imagem real que existe (40.1). |
| #45 mapa de liquidez legível (Viga) | **Pronta.** Três detalhes. |
| #43 M6.3 % direcional v1 (Pavio) | **Pronta.** "Não passou", reproduzido por mim; hash commitado e enviado antes do resultado. |

## O que eu rodei e vi (fato)

- `web`: 248 testes passam, `tsc` limpo, build padrão conclui e o `check-dist` aprova.
- `harness/tools/orderbook`: 15 testes offline passam. Repeti a minha simulação do 39.1 contra o código novo: agora devolve a quantidade certa.
- Gravador: virou o dia sem buraco, três conferências horárias com zero divergentes, cerca de 18 MB por dia sem compactar. O arquivo do dia anterior foi compactado. A virada do dia era um dos caminhos nunca exercitados; agora foi.
- `indicators`: 435 testes passam e as 2 falhas esperadas; `tsc` limpo.
- **Refiz o estudo da v1** com os dados que o Pavio baixou: resultado byte a byte igual ao gravado. Restaurei o arquivo original.
- **Vi a tela pela primeira vez**, pelo screenshot real que a Viga gerou (fica fora do repo, numa pasta temporária; tem saída do indicador privado e não deve ser copiado para lugar versionável). Em 5min. Não vi 60min nem celular, e não mexi na tela.

---

## #39 M6.2a: pronta

- **39.1 (Tick) fechado.** Na volta de um buraco, a conta das janelas anteriores do candle agora fecha antes de o livro novo entrar. Dois testes novos cobrem o caso (buraco no meio do candle; faixa que sumiu durante o buraco). Minha simulação, que dava 40% do valor, dá 100%.
- **39.2 (Viga) fechado.** As barras do livro de agora usam escala fixa, e o valor da barra cheia está escrito ao lado da escala. Conferi no screenshot: o número aparece. Livro fino desenha barra curta.
- O `__pycache__` da pasta do gravador agora está no `.gitignore`.
- Continua valendo da revisão anterior, sem segurar: critério do Roadmap "conferido em 3 momentos contra o livro da Binance" sem registro (39.4); partida do servidor com semanas de arquivo não medida (39.5).

## #40 marcas legíveis: não pronta, um ajuste

**O que passa:** todas as marcas continuam desenhadas (F3 preservado); as antigas ficam só com a seta; marca sem lado virou ponto discreto; o texto completo aparece na legenda do candle sob o cursor; a regra está em arquivo próprio, genérico, testado com indicador falso. Nada do indicador em `web/`.

**40.1 IMPORTANTE (segura): as marcas mais recentes ainda se sobrepõem.**
- **Fato, visto no screenshot de 5min:** das seis marcas com texto, duas ficam legíveis e as outras, do mesmo lado e em candles vizinhos, viram um borrão de letras umas sobre as outras. É o problema que abriu a tarefa, agora concentrado na ponta direita, que é para onde ele olha.
- **Por que vai acontecer sempre:** com a confirmação replicada do original (D29), ela cai quase sempre no candle seguinte ao da saída da faixa. Saída e confirmação são vizinhas por construção, e os dois textos disputam o mesmo espaço. Baixar o número de 12 para 6 não resolve isso; a própria Viga diz que não reabriu a tela depois.
- **Para fechar (sugestão, a escolha é dela):** quando duas marcas com texto estão a poucos candles uma da outra e do mesmo lado, só a mais nova leva texto; a outra fica com a seta, e o texto dela segue na legenda. E reabrir a tela antes de mandar para revisão.

**40.2 DETALHE:** ninguém viu a legenda com um candle marcado sob o cursor, nem no celular (onde não há cursor, só toque). Se a legenda falhar, as marcas antigas ficam sem texto nenhum.

## #45 mapa de liquidez legível: pronta

**O que passa:**
- **Escala absoluta de verdade.** O piso é um número em BTC escolhido por ele na tela (quatro opções), igual para todas as colunas, e não depende do que está carregado. O quantil da versão anterior saiu; meu 39.3 está resolvido.
- **Não é regra escondida.** O piso é filtro de exibição com o número à vista, não uma regra que escolhe zona. Nada privado em `web/`.
- **A escala de preço segue os candles**, e o mapa, as barras, as linhas e as marcas não a esticam. Conferi no código que a camada da liquidez não entra no ajuste do eixo, e no screenshot os candles estão enquadrados. Arrastar o eixo à mão continua possível e faz aparecer o botão de reenquadrar.
- **Legível.** No screenshot as paredes são traços finos atrás dos candles, e os candles ficam nítidos.
- **Sem texto de aviso.** O que há ao lado da escala é a descrição da escala.

**Detalhes:**
- **45.1 "Sem dado" e "sem ordem acima do piso" ficaram parecidos.** O fundo que marcava o trecho conhecido saiu; sobraram duas linhas finas nas bordas, que podem estar fora da tela. Cenário: candle que o gravador não cobriu aparece vazio, igual a um candle em que o livro estava fino. A leitura sob o cursor diferencia ("sem dado do livro"). Se incomodar, uma marca no eixo do tempo para os candles sem gravação resolve sem voltar o borrão.
- **45.2 Acima de 4 vezes o piso tudo tem a mesma cor, e acima de 2 vezes o piso toda barra tem o mesmo comprimento.** Com o piso padrão, uma parede grande e uma muito grande ficam iguais. Os dois limites estão escritos na tela, e ele pode subir o piso. Vale saber.
- **45.3 A causa do "corte" que ele viu é hipótese da Viga** (eixo arrastado à mão), e ela diz isso. Não foi reproduzido. O botão de reenquadrar e o arrasto depois da mudança não foram exercitados por ninguém, nem 60min, nem celular.

## #43 M6.3 % direcional v1: pronta

**O que passa:**
- **O resultado é o que o relatório diz.** Refiz e deu igual: com as variáveis novas a % não ganha da base, e fica pior. O relatório público diz isso sem suavizar.
- **O hash da v1 foi commitado e enviado antes do resultado.** Fato: o commit com as duas linhas de hash é das 20:34 de 02/dez e está no repositório remoto; o resultado da v1 é das 21:06; o hash confere com o arquivo privado de definições. Meu 41.1 está atendido.
- **Uma precisão sobre "antes de baixar":** duas das três fontes novas já estavam no disco um minuto antes do commit; a terceira, sem a qual a conta não roda, terminou de baixar meia hora depois. Então o commit prova "antes de qualquer resultado". "Antes de baixar qualquer dado novo" se apoia no registro do painel, que é local. Para o que importa, basta.
- **O trecho final segue fechado, e dá para provar:** os arquivos desse período não existem no disco, e o download para no mês anterior.
- **Nenhuma % na tela.** A cola dos indicadores não chama o módulo; não há arquivo de modelo.
- **Mesma régua da v0, sem escolha depois de ver.** As definições da v1 herdam tudo e proíbem tirar variável depois do resultado. O Pavio registra como suposição que uma das colunas, vazia em parte do período, pode ter pesado, e não testou sem ela. É o comportamento certo.
- **Orçamento da Binance:** o download foi só no endereço de arquivos estáticos, um por vez com espera e parada em bloqueio. Não tocou a API do gráfico nem a do gravador.
- **Nada privado no arquivo versionável:** sem fórmula, sem parâmetro, sem número do modelo.

**Achados (não seguram):**
- **43.1 IMPORTANTE, e concordo com a proposta dele: não fazer v2 com dado antigo.** Já são duas tentativas no mesmo período de desenvolvimento. Atenção à D44 (pendente): se o Cauan responder "volume negociado por preço", o caminho natural é uma terceira versão com anos de histórico, no mesmo período já visto duas vezes. Se isso acontecer, vale o que escrevi no 34.1: passar no desenvolvimento só dá direito a abrir o trecho final, quem decide é ele, e ele só abre uma vez. O relatório da v2 teria que dizer "terceira tentativa".
- **43.2 DETALHE (decisão do Cauan):** o relatório público lista as famílias de variáveis da v1 (fluxo, volume, basis, funding, open interest, razão de comprados e vendidos). São conceitos públicos, sem conta e sem número, e o resultado foi "não serve". Pela D36 ("fora") eu aceito, mas é o tipo de linha que dá para cortar sem perder nada se ele preferir.
- **43.3 DETALHE:** "não passou duas vezes" mede uma pergunta só (qual zona é tocada primeiro), com zonas tiradas de candles e modelo linear. O relatório diz. Vale repetir ao Cauan junto com a D42, porque ele pediu "o mais provável, subir ou descer", e a resposta honesta até aqui é: com dado gratuito de histórico longo, nada melhora a conta de distância.
- **43.4 DETALHE:** não reconferi a cópia em `Foxy-dados`; na revisão anterior ela já estava atrás.

---

## Para commitar (quando o Maestro decidir)

- **Pode já:** `harness/rounds/m6-3-relatorio.md` (seção v1), `harness/rounds/r3/`, os arquivos de `harness/tools/orderbook/` e a mudança do `harness/autostart.sh`.
- **`web/`:** a liquidez (#39 e #45) pode ir. As marcas (#40) estão nos mesmos arquivos da tela; se for commitar antes do ajuste, não piora nada em relação ao que havia, mas a tarefa segue aberta.
- Nada de `indicators/`. O screenshot não entra no repositório.
