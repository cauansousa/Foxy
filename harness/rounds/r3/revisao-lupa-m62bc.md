# Revisão Lupa: plano M6.2b (perfil de volume) e M6.2c (níveis), antes de virar tarefa

Lupa, 03/dez/2026. Resposta à Bússola, gravada a pedido dela, sem alteração.

**Nada bloqueia.** Cinco pontos IMPORTANTES para entrar no escopo antes de virar tarefa; o resto está ok. Não rodei nem medi nada: é crítica do plano, e não reli o painel para a D42 e a D44, usei o seu resumo.

## M6.2b Perfil de volume

- **IMPORTANTE: candle de 1 segundo que atravessa várias faixas.** A média de 9 USDT vale para o segundo calmo. No segundo de movimento forte, o candle cruza muitas faixas e é o que mais carrega volume. Se o volume cair inteiro na faixa do fechamento, o perfil ganha um pico falso onde o preço só passou. Peço a regra de repartição escrita (é conta de dado, pode ser pública) e uma conferência única contra os negócios individuais de um dia agitado, pelos arquivos públicos.
- **IMPORTANTE: escala absoluta, de novo (39.2 / I6).** Às 00:05 UTC o perfil do dia tem cinco minutos de volume. Com barra relativa ao máximo, ele mostra uma "zona forte" de quase nada. Peço o número de quanto vale a barra cheia, como no livro.
- **IMPORTANTE: o "hoje por REST uma vez" não é um pedido só.** Um dia de candles de 1 segundo são dezenas de pedidos, e o arquivo diário público sai com atraso, então ontem pode precisar de REST também. Cenário: o serviço reinicia em laço no launchd e refaz tudo a cada volta. Peço cache em disco, pedidos espaçados e leitura do peso já gasto pelo IP antes de cada lote, como o gravador faz. Já são quatro processos no mesmo IP.
- **ok:** faixa de 10 USDT alinhada ao livro, processo separado, dados fora do git, sem ponto de controle nem área de valor, sem separar lado.
- **Detalhe:** rotular "spot Binance" e "UTC". O dia vira às 21h de Brasília, e o volume spot é uma fração do que o site que ele citou mostra.
- **Detalhe:** "semana = 7 dias corridos" aqui e "semana anterior" no M6.2c são duas semanas diferentes. Escolham uma definição ou nomeiem as duas.

## M6.2c Níveis

- **IMPORTANTE: os rótulos afirmam, sim.** "Alvo" diz que o preço vai até lá. Além disso, o mesmo nível é alvo para quem está comprado e obstáculo para quem está vendido, e o painel não sabe a posição dele. Use "níveis acima" e "níveis abaixo". Pesa também que v0 e v1 não mostraram que o preço respeita zona.
- **IMPORTANTE: parede do livro em texto ganha peso que o dado não sustenta.** A tela ainda não distingue ordem grande e breve de parede firme (ressalva da #46), e a conferência não enxerga ordem fantasma (M8). Cenário: uma ordem posta para ser vista e retirada em segundos aparece na lista como nível, ao lado da máxima da semana. Peço permanência mínima e piso em quantidade absoluta na regra, e que o item suma quando o livro estiver velho ou em buraco. Corrigir o M8 antes disso seria o certo.
- **IMPORTANTE (não sei): o VTX diário tem paridade conferida?** A paridade que eu vi foi em outros tempos gráficos. Se o diário nunca foi comparado com o original, é um nível não conferido exibido como fato. O Pavio responde isso em uma linha.
- **ok:** painel de texto, até 4 por lado por distância, só fato, nenhuma % e nenhuma ordem de "mais provável". Regra de seleção em `indicators/`, web só lista, mês fora, nós de volume só na v2 com piso absoluto.
- **Detalhe:** o ATR deve usar só dias fechados, senão a distância muda ao longo do dia e difere entre página curta e longa.
- **Detalhe:** item juntado lista os nomes, sem destaque nem contagem de "confluência". Destacar seria ordenar por força.
- **Detalhe:** testes da web com dado inventado, e o painel fora do build publicado (`check-dist`), como o resto.

## Para registrar

- **Trava 5:** se esses níveis virarem variáveis de uma futura %, é a terceira tentativa no mesmo período; quem decide é o trecho final (43.1).
- **Prazo:** seguir com dia e semana e perguntar no painel sem travar está ok. Nenhum prazo foi prometido, e deve continuar assim.

---

# Revisão das entregas: #47, #48, #49 e #50 (03/dez/2026)

Lupa. Só este arquivo foi escrito. Sem regra privada, sem parâmetro, sem valor do Profit. Não parei nenhum serviço.

## Vereditos

| Tarefa | Veredito |
|---|---|
| #47 M6.2b dados (Tick) | **Pronta.** Falta um passo operacional: o serviço foi ligado à mão, não está no launchd. |
| #48 M6.2b tela (Viga) | **Não pronta, por um defeito só (48.1).** Correção pequena. |
| #49 M6.2c regra (Pavio) | **Pronta.** |
| #50 M6.2c painel (Viga) | **Pronta.** |

## O que eu rodei (fato)

- `harness/tools/volume-profile`: 9 testes offline passam. `harness/tools/orderbook`: 15 passam.
- `web`: 282 testes passam, `tsc` limpo, build conclui e o `check-dist` aprova.
- `indicators`: 450 passam e as 2 falhas esperadas de sempre; `tsc` limpo.
- Serviço no ar: `/volume` responde em `127.0.0.1:8766`; com outro nome de servidor, 403.
- **Conferi o volume contra a Binance** (um pedido público de candle diário): o dia fechado de ontem bate até a última casa com o cache "exato", e o total de hoje bate com o candle diário em formação, a menos dos minutos de diferença entre as duas leituras. O total do dia está certo; o que é aproximado em hoje é a distribuição por faixa.
- Simulação do defeito 48.1 com o código do servidor e uma pasta de cache sem o dia de hoje.
- Vazamento: procurei nos arquivos novos e no diff por nome de indicador, nome de nível, parâmetro da regra, nome de corretora, caminho pessoal e segredo. Nada. A pasta de dados do perfil e o `__pycache__` estão ignorados (conferido com `git status --ignored`).

Não rodei: a tela no navegador. Não há captura de tela desta leva; o que a Viga diz ter visto é relato dela. Ninguém testou celular nem 60min.

---

## #47 serviço do perfil de volume: pronta

### O que passa
- **Meu ponto 1 (repartição):** a regra está escrita, é conta de dado e pode ser pública. A conferência contra os negócios foi feita em dois dias e **mudou a decisão**: como o candle de 1 segundo achata pico real, os dias fechados passaram a vir dos negócios (exato) e só hoje usa a regra. É a resposta certa à medição, e está contada sem enfeite no README.
- **Meu ponto 3 (orçamento):** cache em disco, um pedido por segundo, peso do IP lido antes de cada lote, espera crescente gravada em disco, reinício continua de onde parou. Segui os caminhos de falha: nenhum repete mais rápido que isso. Dia fechado não gasta peso (arquivo público, com soma de conferência).
- Só leitura, sem chave, sem dependência, `User-Agent` genérico. Sem lado, sem ponto de controle, sem área de valor.
- O JSON diz o que falta (`missing`), o que é aproximado (`approx`) e quando está velho (`stale`).

### Achados (não seguram)
- **47.1 IMPORTANTE (operacional): não está no launchd.** Cenário: o Mac reinicia, o gravador e o servidor voltam sozinhos, o perfil não. A tela passa a mostrar "volume atrasado" e, depois das 21h de Brasília, cai no defeito 48.1. Entra no `autostart.sh` antes de dizer ao Cauan que está lá.
- **47.2 IMPORTANTE (para registrar): "hoje" é a janela que ele mais olha e é inteira aproximada.** A medição do próprio Tick mostra faixa de preço redondo saindo com uma fração pequena do real. A tela diz "aproximado", o que é honesto, mas o desenho de hoje subestima justamente os picos. Caminho sem custo de orçamento, se o Cauan sentir falta: ouvir o fluxo de negócios ao vivo, como o gravador faz com o livro; aí só o trecho anterior à partida fica aproximado. É tarefa nova, não desta.
- **47.3 DETALHE: o Roadmap ficou atrás do código.** Ele ainda diz "fonte: candles de 1 segundo" e põe "perfil negócio a negócio" como fora. A Bússola acerta o texto.
- **47.4 DETALHE:** falha ao baixar o arquivo diário conta como falha da API e segura os pedidos de hoje pela espera crescente. Dois contadores separados resolveriam.
- **47.5 DETALHE:** `verify` com dia cujo arquivo ainda não saiu termina em divisão por zero em vez da mensagem prevista.
- **47.6 DETALHE:** na primeira partida são seis arquivos grandes baixados em seguida, sem intervalo. É servidor de arquivos público, fora da API; acontece uma vez.
- **47.7 DETALHE:** a soma de conferência vem do mesmo servidor do arquivo: protege de arquivo corrompido, não de arquivo trocado. Suficiente para uso local.

---

## #48 tela do perfil de volume: não pronta

### O que passa
- **Meu ponto 2 (escala absoluta):** a barra cheia vale um número fixo, escrito na tela e escolhido por ele; não depende do maior valor da janela. Barra que passa do teto é cortada e marcada. Cinco minutos de volume desenham cinco minutos de barra.
- Rótulos: spot Binance, UTC, nome da janela, intervalo coberto, total, dias sem dado e dias aproximados. Nada é destacado nem ordenado. Cinza, atrás dos candles, do lado oposto ao livro.
- Desligado não pede nada. Resposta malformada é recusada inteira. Testes só com dado inventado. Fora do build publicado.

### 48.1 IMPORTANTE (segura): sem dado de hoje, a tela recusa a resposta inteira e diz que o servidor não respondeu
- **Onde:** quando o dia de hoje ainda não tem nenhum segundo no cache, o servidor manda a hora do último dado vazia (está no teste dele). A leitura da web exige essa hora como número, no corpo e em cada janela, e joga fora a resposta toda.
- **Simulação (fato):** cache só com dias fechados. O servidor devolve hora vazia, `stale` verdadeiro e a janela de 7 dias com dezenas de milhares de BTC exatos. A web descartaria tudo isso.
- **Cenário 1, todo dia:** às 21h de Brasília o dia UTC vira e hoje fica vazio até o serviço buscar o primeiro lote. Nesse intervalo a tela diz "Servidor do volume não respondeu", o que é falso.
- **Cenário 2, persistente:** o serviço do perfil parado (47.1) e o dia vira. A tela fica nessa mensagem para sempre; página recarregada não mostra nem os seis dias exatos que o servidor está entregando.
- **Para fechar:** aceitar a hora vazia. "Hoje: sem dado", os 7 dias desenhados com o dia de hoje na lista de "sem dado ainda", e a linha de atraso sem data. Mais um teste com esse corpo. É o caso "serviço atrasado", que a própria Viga listou como não testado.

### Detalhes (não seguram)
- **48.2** A barra cheia padrão foi tirada de hoje, que teve cerca de cinco vezes o volume de um dia comum desta semana. Num dia comum as barras vão sair curtas com o padrão. É honesto (é o que a escala absoluta faz) e há seletor; só não estranhar.
- **48.3** "Aproximado" não diz para que lado erra. Uma palavra a mais ("picos saem menores") diria; é dado sobre o dado, não aviso.
- **48.4** A leitura sob o cursor mostra duas casas decimais de BTC também em faixa aproximada. Precisão que o número não tem.
- **48.5** O volume vem ligado por padrão. Só existe no servidor de desenvolvimento, na máquina dele: aceito.

---

## #49 regra dos níveis: pronta

### O que passa
- **Regra em `indicators/`, fora do git;** a cola só acrescenta um campo opcional. Linhas, marcas e frases não mudam (há teste).
- **Só fato:** máxima e mínima passadas e um nível do indicador por lado. Nenhum peso, nenhuma %, nenhuma ordem além da distância.
- **Amplitude média só com dias fechados** (meu detalhe): confere no código e há teste conferido à mão.
- **Página curta e longa iguais por construção:** a lista depende só dos diários fechados e do último candle fechado. Há teste para isso e para o candle em formação.
- **Sem aproximação:** faltando dia fechado, o campo não vai. Semana anterior incompleta, sai sem ela.
- **Junção sem destaque:** a linha leva os nomes e a distância do mais perto; nada conta nem ordena por quantidade de nomes.
- Paredes do livro ficaram fora, como combinado.

### Achados (não seguram)
- **49.1 IMPORTANTE (já no Roadmap, tarefa #53): o nível do indicador no bitcoin nunca foi conferido contra o original.** No painel ele aparece na mesma tabela que máxima e mínima, que são fato de mercado. O nome diz de onde vem, o que basta para ele distinguir. Enquanto a #53 não fechar, é saída não conferida.
- **49.2 DETALHE: nome original sem aspas.** O critério do M2b+M3 diz que nome original de nível aparece só como rótulo, entre aspas. No painel alguns nomes originais trazem palavra de compra ou de venda e vêm sem aspas, numa lista de texto. Tela só dele e nome do indicador dele: não seguro. Pôr as aspas no nome que o módulo manda.
- **49.3 DETALHE:** a distância é medida do último candle fechado; em 60min ela pode ter quase uma hora, e um nível listado "acima" pode já ter sido cruzado. A tela diz de que candle mediu. Suficiente.
- **49.4 DETALHE:** na virada do dia UTC a lista inteira troca de uma vez, e some por alguns instantes se o diário de ontem ainda não chegou fechado. Comportamento esperado; vale ele saber.

---

## #50 painel dos níveis: pronta

### O que passa
- **A web só lista.** Não escolhe, não junta, não ordena, não mede: descarta item malformado e o que passa do quarto por lado. Nenhuma linha nova no gráfico.
- Títulos "Níveis acima" e "Níveis abaixo". Nomes juntados com separador simples, sem negrito nem contagem.
- A linha de cabeçalho diz de onde a distância foi medida e que a amplitude usa só dias fechados em UTC.
- Testes com níveis inventados; nenhum nome real de nível em `web/`. Fora do build publicado.

### Detalhes (não seguram)
- **50.1** O leitor aceita uma segunda forma de lista (plana) que o módulo não usa. Caminho sem uso real é caminho sem teste real; tirar quando mexer.
- **50.2** O caso "Sem níveis" não foi visto na tela.
- **50.3** "Do mais perto ao mais longe" é o que o módulo promete; a web não confere. Certo pelo contrato (ela não ordena), mas um teste local em `indicators/` já cobre.

---

## Para commitar (quando o Maestro decidir)

- **Pode já, por nome:** `harness/tools/volume-profile/{vprofile.py,test_vprofile.py,README.md}`, a linha nova do `.gitignore`, as mudanças em `harness/tools/orderbook/{book.py,README.md}`, e de `web/` o que é dos níveis (`LevelsPanel.tsx`, `levels.ts`, `levels.test.ts`, `overlay/`).
- **Depois do 48.1:** os arquivos do volume em `web/` (`src/volume/`, `volume*.ts`, `VolumePanel.tsx`, `useVolume.ts`). `ChartPage.tsx`, `CandleChart.tsx`, `chart.css` e `web/README.md` misturam as duas entregas: ou vão junto depois da correção, ou tudo de `web/` espera.
- Nada de `indicators/` nem de `data/` vai para o git.

## Continua valendo

Uma bolsa só, spot, fração do que o site citado mostra. Termos da Binance não lidos. Celular e 60min sem teste. Mês e paredes do livro na v2 só com critérios que eu ainda vou ver. Se estes níveis virarem variáveis de uma %, quem decide é o trecho final.
