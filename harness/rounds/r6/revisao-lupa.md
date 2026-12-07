# Rodada 6: revisão da Lupa (#89, #93, #90, #83, #78, #70)

Lupa, 07/dez/2026. Só este arquivo foi escrito. Sem fórmula, sem parâmetro do método, sem valor do Profit, sem frase do leitor. Não parei nenhum serviço.

## Vereditos

| Tarefa | Veredito |
|---|---|
| #89 séries de 5 min em três bolsas (Tick) | **Pronta.** Um achado importante que não segura (89.1). |
| #93 layout novo, correções (Viga) | **Pronta.** 94.1 e 94.2 corrigidos; 94.3 e 94.4 também. |
| #90 tela do mapa (Viga) | **Pronta como tela.** Só mostra dado real depois do hash do mapa (#74), que ainda não tem meu ok. Dois detalhes (90.1, 90.2). |
| #83 histórico de WIN e WDO (Tick) | **Pronta.** A pesquisa responde o que foi pedido; as condições de uso estão abaixo. |
| #78 cobertura dos dados (Tick) | **Não pronta, por uma linha** (78.1). |
| #70 sombra, versão 2 (Pavio) | **Pronta.** 70.1 e 70.2 atendidos. O hash pode e deve ser commitado; está parado desde 04/dez. |

## O que eu rodei (fato)
- `web`: 325 testes passam, `tsc` limpo, build conclui, `check-dist` aprova.
- `harness/tools/derivatives`: 9 testes offline de `series.py` passam. Rodei o `summary` (só lê arquivo local).
- `indicators`: 596 testes passam, com as 2 falhas esperadas de sempre.
- Os 11 hashes de `m7-2-sombra.sha256` batem com os arquivos privados de agora.
- Não existem `indicators/shadow-log` nem `indicators/liqmap-out`: sombra e mapa não gravaram nada.
- Não abri a tela. Olhei um print da Viga com dado inventado.

---

## #89 séries de 5 min (Binance, Bybit, OKX): pronta

**O que passa**
- Só leitura de rotas públicas, sem chave, identificação genérica, nada pessoal. Dados fora do git (conferido).
- Um pedido por segundo por bolsa no máximo; em regime, cada série é pedida uma vez a cada 5 min. Recusa da bolsa pausa só aquela bolsa, com espera crescente guardada em disco. Na Binance vale o mesmo teto de peso do outro gravador.
- Rodada sempre no mesmo segundo do minuto: sem rajada depois de o Mac acordar.
- Candle em formação nunca é gravado. Erro no meio de um repreenchimento não grava nada daquela série.
- **Hora de chegada em toda linha**, e a linha entregue ao mapa leva a maior das duas chegadas (candle e contratos em aberto). É o que a conferência do mapa precisa.
- Resumo agora (fato): sete séries, nenhuma com ponto faltando no meio, nenhuma falha registrada. Binance, Bybit e candles da OKX com 30 dias; contratos em aberto da OKX em 5 min com 4 dias.

**89.1 IMPORTANTE (não segura): há um caminho em que o buraco não se cura**
- **Onde:** o repreenchimento anda para trás página a página. Se a bolsa devolver página vazia, ou ignorar o limite de data, antes de alcançar a última linha gravada, o programa **não trata como erro**: grava só o pedaço mais novo.
- **Cenário:** o Mac dorme 6 horas; ao voltar, a segunda página da bolsa vem vazia por instabilidade. Grava-se a última hora. Na rodada seguinte a última linha já é recente, e as 5 horas do meio nunca mais são pedidas.
- **O que limita o dano:** o `summary` mostra "faltando no meio", e para o mapa buraco é linha ausente, não dado errado.
- **Para fechar:** se a caminhada terminar sem alcançar a última linha gravada (e sem ser o limite do que a bolsa guarda), não gravar nada naquela rodada. E um teste desse caso.

**Outros**
- **89.2 Detalhe:** o limite entre "ao vivo" e "atrasado" do mapa (V3 da minha conferência) ainda não pode sair daqui: o serviço foi iniciado há minutos e há poucas linhas ao vivo. As poucas que há chegaram entre 2 e 4,5 minutos depois do fechamento. Medir de novo com um dia de regime.
- **89.3 Detalhe:** rodar `record --once` à mão com o serviço ligado grava linhas repetidas. A leitura as junta; não corrompe.
- **89.4 Observação (suposição):** os números dos processos sugerem que todos os serviços foram reiniciados juntos ao instalar este. Se foi, livro e derivativos têm um buraco curto e marcado nesse instante.
- **Continua valendo:** termos de uso de Bybit e OKX não lidos, limites oficiais de pedidos não conferidos (o Tick diz). Uso local, o dado não sai da máquina.

---

## #93 layout novo, correções: pronta
- **94.1:** a "ordem parada mais próxima" saiu do resumo, e o código dela foi removido. O resumo tem o preço e a frase do módulo, mais nada.
- **94.2:** a linha fechada de cada painel mostra o estado quando há um (indicador falhou, não instalado, aquecendo, atrasado; livro e volume sem servidor, sem dado recente, atrasado), em destaque quando é falha.
- **94.3:** ao tocar, o canto mostra o nome da linha mais próxima do preço apontado. É consulta pelo dedo, não escolha da página.
- **94.4:** "spot" ou "futuros" ao lado do ativo, conforme a visão.
- Nada novo a apontar. Continua sem teste em celular de verdade, em 60 min e nos estados de falha.

---

## #90 tela do mapa: pronta como tela

**Contra as condições de `criterio-lupa.md`**
- **C2:** valor da cor cheia escrito ao lado da escala, na unidade do dado; piso mostrado também em valor absoluto. Atendida.
- **C3:** os "mais fortes" vêm prontos de quem calcula; a web não escolhe nada. Sem as palavras proibidas. Atendida na web; depende de o gerador mandar as zonas da definição única.
- **C4:** a linha da conferência chega pelas linhas "sobre o dado" e aparece junto da escala. Atendida, com a ressalva 90.1.
- **C6:** cores próprias, que não são as do livro nem as dos candles; visão separada, com o preço do próprio dado como linha e "futuros" no topo. Atendida.
- **V2 (lado da tela):** a tela já aceita o instante da última coluna e, com dado velho, deixa de ler "mais fortes" e somas e escreve "Atrasado". Falta o gerador mandar o campo.
- Sem frase, % ou "sugiro". O rótulo do dado fica sempre ao lado do preço.

**O que mais passa**
- A web não sabe como nada é calculado. Arquivo fora do formato é recusado inteiro.
- Os arquivos só são servidos pelo servidor local, três nomes fixos, só leitura. No build publicado a visão não existe.
- O modo de dado inventado só existe no servidor local e leva "inventado" no nome do dado, nos lados e na unidade.

**Achados (não seguram)**
- **90.1 Detalhe:** a fração explicada e a linha da conferência somem quando o mapa está vazio e quando está atrasado. São justamente os momentos em que ele mais precisa ler "o mapa explica quase nada". Mostrar sempre.
- **90.2 Detalhe:** o eixo de preço abrange toda célula pintada. Suposição: com dado real haverá faixas muito longe do preço, o eixo estica e o trecho perto do preço fica espremido. Ver com o primeiro dado real; não mexer antes.
- **90.3 Lembrete:** a soma "até 1%, 3%, 5%" de cada lado é conta simples da web sobre o dado, que eu aceitei. Não pode virar frase do tipo "mais de um lado que do outro".

---

## #83 histórico de WIN e WDO: pronta
- O arquivo responde: não há meses de intradiário gratuito com licença clara. Não traz valor de candle.
- **Condições de uso do que ele achou:**
  - export bruto inteiro (mais pregões do que os usados): legítimo como versão 2 só de WIN e WDO, com definições e hash novos antes; essas linhas saíram sem número na versão 1;
  - WDO vem reajustado por proporção: o custo se calcula no preço real;
  - arquivo público da B3: nenhum pedido automático. Baixado à mão, só depois de alguém ler o termo de uso do dado (eu não li);
  - a base acadêmica de contrato cheio não substitui o mini.
- **Fato a registrar:** o Tick fez 3 pedidos por script ao site da B3 antes de reler o termo, parou, apagou e declarou. Conduta certa depois do erro; não repetir.

---

## #78 cobertura dos dados: não pronta, por uma linha
- O levantamento é bom e separa fato de suposição.
- **78.1 IMPORTANTE (segura):** o arquivo afirma como fato que o export tem 10 pregões por ativo. A #83 mostrou que o export bruto tem mais (o de 10 é um recorte). O relatório de precisão cita esta cobertura. **Para fechar:** uma linha de correção no próprio arquivo, apontando para `historico-b3-tick.md`.

---

## #70 sombra, versão 2: pronta
- **70.1 atendido:** dado de derivativos só vale para um candle se já tinha chegado quando a linha daquele candle foi gravada. Li esse trecho; há teste.
- **70.2 atendido:** o hash cobre definições, base, código, a função da linha gravada, a regra, os parâmetros e os limiares do leitor, e o script do placar. Os 11 batem.
- Chave desligada, início não fixado, nenhuma linha gravada.
- **O que eu não fiz:** não reli o código inteiro da versão 2; li a parte que mudou e rodei os testes.
- **IMPORTANTE (operacional): o arquivo de hash está fora do git desde 04/dez.** Enquanto não for commitado e enviado, o registro não pode ligar, e cada dia parado é um dia a menos de amostra. Commitar agora.
- **A dizer ao Cauan quando o placar aparecer:** as variáveis da sombra vêm do livro e da curva, e ele disse na rodada 6 que a liquidez que ele lê é o mapa. O mapa só entra na sombra como versão nova, depois da conferência, com placar zerado.

---

## Para o git, por nome

**Pode já**
- `harness/tools/derivatives/series.py`, `test_series.py`, `README.md`; `harness/autostart.sh`
- `harness/rounds/m7-2-sombra.sha256` e `harness/rounds/m7-2-sombra.md` (quanto antes)
- `harness/rounds/m7-1-limiares.sha256` (as linhas da regra do leitor, pedidas no 71.2)
- `harness/rounds/r4/referencia-coinglass-heatmap.md`
- `harness/rounds/r5/historico-b3-tick.md`, `m82-plano-bussola.md`, `m82-critica-lupa.md`
- `harness/rounds/r6/pedido.md`, `criterio-lupa.md`, `revisao-lupa.md`
- `harness/rounds/design/auditoria-viga.md`, `revisao-lupa.md`
- Layout e tela do mapa, juntos (um depende do outro): `web/src/chart/ChartPage.tsx`, `CandleChart.tsx`, `LevelsPanel.tsx`, `LiquidityPanel.tsx`, `OverlayPanel.tsx`, `VolumePanel.tsx`, `chart.css`, `Fold.tsx`, `HeatView.tsx`, `useHeat.ts`; `web/src/heat/` (os seis arquivos); `web/build/heatFiles.ts`, `heatFiles.test.ts`; `web/vite.config.ts`, `web/src/vite-env.d.ts`, `web/README.md`

**Ainda não**
- `harness/rounds/m7-3-mapa.sha256` e `m7-3-mapa-estimado.md`: **atualização do mesmo dia:** V1 a V3 entraram e eu dei ok (ver `criterio-lupa.md`). Podem ir assim que o Pavio gravar o arquivo de hash com os cinco arquivos da versão 2; conferir que os hashes são os da minha testemunha.
- O hash do M8.2: **atualização do mesmo dia:** E1 a E3 entraram e eu dei ok (ver `r5/m82-critica-lupa.md`). Pode ir assim que o Pavio gravar o arquivo.
- O hash da conferência do mapa (#91): espera F1, F2, a medida do Tick e a minha leitura do código.
- `harness/rounds/r5/dados-tick.md`: depois da linha do 78.1.

**Nunca:** `indicators/`, `d9/`, prints com dado real, e as pastas `data/` dos gravadores.
