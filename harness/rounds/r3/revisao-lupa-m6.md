# Revisão Lupa: M6, tarefas #39, #41 e #34

Lupa, 02/dez/2026. Só este arquivo foi escrito. Sem fórmula, sem coeficiente, sem número do modelo, sem valor do Profit. Não parei nenhum serviço.

## Vereditos

| Tarefa | Veredito |
|---|---|
| #39 M6.2a liquidez no gráfico (Viga + Tick) | **Não pronta.** Dois defeitos pequenos, um de cada lado (39.1 e 39.2). |
| #41 M6.3 % direcional v0 (Pavio) | **Pronta.** Resultado "não passou", honesto e reproduzido por mim. Nenhuma % na tela. |
| #34 seção M6 do Roadmap (Bússola) | **Pronta**, com uma precisão a fazer na trava (5), que já está sendo posta à prova pela v1 (34.1). |

## O que eu rodei (fato)

- `web`: 243 testes passam, `tsc` limpo, build padrão conclui e o `check-dist` aprova (o gráfico e a liquidez não entram no build publicado).
- `harness/tools/orderbook`: 13 testes offline passam.
- Servidor local do livro: responde em `127.0.0.1:8766`; pedido com outro nome de servidor recebe 403; rota desconhecida 404; sem cabeçalho de acesso entre origens. Pelo proxy do gráfico (`/liq`) responde igual.
- Gravador e servidor foram reiniciados depois da correção do M1 da revisão anterior (processos mais novos que o arquivo). A conferência horária gravada deu zero divergentes.
- `indicators`: 435 testes passam e as 2 falhas esperadas de sempre; `tsc` limpo.
- **Refiz o estudo do Pavio** no trecho de desenvolvimento, com os dados que ele baixou: o resultado saiu byte a byte igual ao gravado. Restaurei o arquivo original.
- O hash em `m6-3-definicoes.sha256` confere com o arquivo privado de definições.
- Simulação offline do defeito 39.1 (abaixo).

Não rodei: a tela no navegador. A Viga diz que conferiu em 5min; ninguém viu em 60min nem no celular.

---

## #39 M6.2a liquidez no gráfico: não pronta

### O que passa
- **Sem regra e sem %.** O código da web só lê, soma por faixa e pinta. Nada escolhe "zona", nada ordena. O servidor só lê os arquivos gravados e **não fala com a Binance**: orçamento intacto, e a tela só conversa com a própria máquina.
- **Nada privado no git.** Os testes usam livro inventado. Dado gravado não entra no repositório.
- **O desenho termina onde o dado termina.** Fundo discreto no trecho conhecido de cada coluna, nada fora dele, candle sem gravação fica vazio. Resposta malformada é recusada inteira.
- **Livro velho some.** "Agora" vira vazio se a última janela tem mais de 30 segundos ou o livro está em buraco.
- **Sem texto de aviso.** O painel tem estado e números, não advertência.
- **Página curta e página longa:** as colunas saem dos arquivos, iguais para qualquer página.
- **Desligado não pede nada**, e gráfico e indicadores ficam como antes.

### 39.1 IMPORTANTE (segura; Tick): candle com buraco no meio sai com quantidade menor do que a gravada
- **Onde:** no servidor, na média por candle. Quando o livro volta de um buraco, o estado anterior é zerado antes de a conta do candle em andamento registrar o que havia nas janelas já gravadas daquele candle.
- **Simulação (fato):** uma faixa com a mesma quantidade em todas as cinco janelas gravadas de um candle, com um buraco entre a terceira e a quarta. O servidor devolve 40% da quantidade real.
- **Cenário:** todo buraco cai dentro de algum candle, e há ao menos um por dia (a conexão dura no máximo 24 horas). No gráfico de 60 minutos, um buraco de um minuto perto do fim da hora apaga quase toda a hora: a coluna aparece fraca, como se as ordens tivessem saído. É liquidez que "sumiu" só no desenho.
- **Para fechar:** antes de zerar o estado na volta do buraco, fechar a conta das janelas anteriores; e um teste com buraco no meio do candle (o teste de buraco que existe não cobre a média).

### 39.2 IMPORTANTE (segura; Viga): as barras do "livro de agora" não têm referência absoluta
- **Onde:** a barra mais longa é sempre a maior faixa do instante, e o valor que ela representa não aparece em lugar nenhum. A leitura sob o cursor mostra só a média do candle, não o livro de agora.
- **Cenário:** madrugada de livro fino e tarde de livro cheio mostram a mesma barra de comprimento máximo. O Cauan lê parede grande onde há pouca coisa. É o caso do meu I6: intensidade relativa ao que se vê sempre mostra uma zona forte.
- **Para fechar:** escrever ao lado da escala quanto vale a barra cheia (o número já é calculado), ou usar para as barras a mesma escala fixa do mapa. É número ao lado de número, não aviso.

### Detalhes (não seguram)
- **39.3** O topo da escala de cor é o valor que 98% das faixas carregadas não passam. Está escrito na tela, e é o mesmo para todas as colunas: aceito. Mas ele muda quando muda o que está carregado (5min contra 60min, e a cada coluna nova), então a mesma faixa troca de cor sem a quantidade mudar, e por construção sempre há células na cor máxima. Um topo fixo, escolhido por ele, acabaria com isso.
- **39.4** O critério do Roadmap "igual ao livro da Binance no mesmo instante, conferido em 3 momentos" não tem registro de ter sido feito. A conferência horária do gravador cobre o livro local, não o que chega à tela.
- **39.5** Na partida, o servidor relê até cerca de três semanas de arquivos antes de responder. Hoje é instantâneo; com semanas gravadas a primeira resposta pode demorar. Não medido, como a própria Viga diz do desenho com 500 colunas.
- **39.6** A cor soma compra e venda. A leitura sob o cursor separa. Suficiente.
- **39.7** O `/liq` sai pelo mesmo endereço do gráfico, então quem alcança o gráfico pelo Tailscale alcança o livro gravado. Mesmo limite de antes: só `serve`, nunca `funnel`.
- **39.8** O achado M8 da revisão do gravador (a conferência não enxerga ordem fantasma) eu não reconferi aqui.

---

## #41 M6.3 % direcional v0: pronta

### O que passa
- **O resultado é o que o relatório diz.** Refiz e deu igual: o modelo completo não ganha da base, e em um dos anos é pior. O relatório não suaviza isso.
- **Nenhuma % na tela.** A cola dos indicadores não chama o módulo e não existe arquivo de modelo. Pela B2 e pela pergunta ao Cauan (D42, pendente), é o certo.
- **O trecho final não foi aberto, e dá para provar:** os arquivos desse período nem foram baixados, e o script recusa abrir duas vezes.
- **Meus pontos da rodada 3:** B1 (uma definição só, a que compara os dois lados), I1 (base medida no próprio passado, nas mesmas janelas), I3 (intervalo entre treino e teste, só o que existia até cada instante, regra para as duas zonas no mesmo candle, um código só), I4 (N em episódios, margem por dia), I5 (teste de página curta contra longa e de "não usa o futuro"). Todos atendidos nas definições e no código que li.
- **Nada privado nos dois arquivos versionáveis.** O relatório público não traz regra, parâmetro nem número do modelo; o outro arquivo é só hash e nome de arquivo.
- **O relatório diz o próprio limite:** as zonas da v0 saem de candles, não do livro, que é o que o Cauan chama de liquidez.

### Achados (não seguram)
- **41.1 IMPORTANTE para a v1, não para a v0: o carimbo é fraco.** O hash foi registrado no painel antes de a pasta de dados existir (as horas batem), mas o painel é um arquivo local que qualquer um edita, e o arquivo de hash ainda não foi commitado. Na v0 não importa: o resultado foi negativo, ninguém ganha com adiantar a data. Na v1 importa. Cenário: a v1 passa, e a única prova de que as definições vieram antes do resultado é um arquivo local. **Commitar e enviar o arquivo de hash agora**, antes de a v1 ter resultado (ela já está em andamento: há um segundo hash no arquivo e dados novos sendo baixados).
- **41.2 DETALHE:** o estudo é só em 5 minutos. Se um dia houver %, vale para 5min; em 60min a tela não mostra nada até haver medição própria.
- **41.3 DETALHE:** os casos sem desfecho no prazo ficaram fora da nota (declarado antes, fração pequena). A % passa a significar "dado que uma das duas foi tocada no prazo". Vale lembrar quando for rotular.
- **41.4 DETALHE:** a cópia em `Foxy-dados` já está atrás da pasta de trabalho (arquivos da v1). Segue manual e sem histórico (D19).

---

## #34 seção M6 do Roadmap: pronta

### O que passa
- A ordem está certa: gravar, mostrar o livro como dado, e a % só depois e sempre como "% · base · N".
- Mapa de liquidação, dado pago, outras bolsas, envio de ordem e texto de aviso estão fora, por escrito.
- Os critérios do M6.3 trazem as travas da rodada 3, e os riscos abertos são os reais, inclusive "mais variáveis até ficar bom é ajuste olhando o resultado".
- Nenhum prazo prometido.

### 34.1 IMPORTANTE: a trava (5) precisa dizer qual dado conta como "nunca viu"
- **Texto:** "cada leva nova de variáveis é versão nova, definida antes e medida em dado que nunca viu." A intenção está certa.
- **O que está acontecendo (fato):** a v1 foi definida e travada com hash, e vai ser medida no mesmo período de desenvolvimento em que a v0 já foi medida. As variáveis são novas; o período não é. O time já olhou o resultado desse período uma vez.
- **Cenário:** v1, v2, v3, cada uma com hash e "definida antes". Cada tentativa tem uma chance pequena de passar por sorte no mesmo período. Na quinta ou sexta, uma passa. Todas cumpriram a letra da trava.
- **O que só o trecho final resolve:** ele é o único dado que ninguém viu, e só pode ser aberto uma vez. Depois que uma versão abrir, a seguinte não tem mais dado virgem além dos meses que ainda vão acontecer.
- **Precisão que eu peço no texto:** (a) "dado que nunca viu" é o trecho final, ou meses posteriores a ele; o período de desenvolvimento não conta; (b) passar no desenvolvimento só dá direito a abrir o trecho final; quem decide é ele; (c) aberto o trecho final, a versão seguinte espera meses novos; (d) o relatório de cada versão diz quantas versões já foram tentadas. E o hash commitado antes do resultado (41.1).

### Outros
- **34.2 IMPORTANTE (negócio, suposição minha): a leitura da D35 pode não ser o que ele olha.** Ele respondeu "posição das ordens" e citou um site de terceiros. O time leu como "livro spot da Binance". Eu não abri a página. O que sei é que esse tipo de site costuma juntar várias bolsas e mostrar futuros; o livro de uma bolsa só, com 2% de alcance, pode ser bem menos do que ele tem em mente. Com o M6.2a na tela, vale uma pergunta curta a ele: "é isto que você olha lá?". Antes de semanas de gravação apoiadas nessa leitura.
- **34.3 DETALHE:** na D37 ele fala em "ter essa certeza". Uma % não dá certeza, e a primeira medição mostrou que talvez nem dê vantagem. Ninguém prometeu; o risco é de expectativa. A D42 é o lugar certo para isso aparecer, e o Pavio a abriu.
- **34.4 DETALHE:** o M6.1 aparece como "em andamento", coerente: o critério de dois dias seguidos ainda não pode ter sido cumprido.

---

## Para commitar (quando o Maestro decidir)

- **Pode já:** `harness/rounds/m6-3-relatorio.md`, `harness/rounds/m6-3-definicoes.sha256` (este, quanto antes), `harness/rounds/r3/`.
- **Depois das correções da #39:** os arquivos de `web/` e de `harness/tools/orderbook/`, por nome. Há `__pycache__` nessa pasta fora do `.gitignore`: não usar `git add` na pasta inteira.
- Nada de `indicators/` vai para o git.
