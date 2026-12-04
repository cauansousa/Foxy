# Rodada 4: plano da Bússola para o M7 (antes da Lupa)

Base: `pedido.md`, `pavio.md`, `tick.md`, `viga.md`. Nada aqui é "sugiro": o M7.1 descreve, o M7.2 só fala se medir.

## M7.1 Leitor, primeira entrega (pequena)
Três linhas no painel de leitura que já existe, uma por bloco, com a hora do candle fechado. O texto e o título de cada bloco vêm do módulo privado; a web só mostra.
1. **Curva:** um estado por vez, sempre com a direção: de lado; subindo; caindo; subindo ou caindo acelerando; subindo ou caindo perdendo força. Calculado no fechamento suavizado do 60 min, fixo, com o rótulo dizendo "60 min". Sem memória entre candles. Curva = preço (decisão do time; o Pavio perguntou se seria outra).
2. **Liquidez:** total parado acima e abaixo, na mesma distância fixa dos dois lados (uma que caiba sempre no trecho completo do livro), em quantidade absoluta, mais a maior faixa de cada lado com distância em % e quantidade. Só colunas de candle fechado, nunca o livro "agora".
3. **Volume:** volume do candle contra a mediana da mesma hora do dia nos últimos dias ("volume 3x o normal desta hora").

Dado velho: curva e volume seguem a regra de série incompleta que já existe. Liquidez sem coluna do último candle fechado, com buraco ou cobertura baixa: linha de estado "liquidez: sem livro para este candle" (proposta da Viga; cedo, eu queria o bloco sumindo).

## M7.1 segunda leva (depois)
- **Parede com permanência:** só depois de uma semana gravada e do defeito de ordem fantasma corrigido; tempo mínimo e piso travados olhando só quanto as ordens duram, nunca o que o preço fez. Pede campo novo no servidor do Tick.
- **Binance x oráculo:** só o número, sem limiar, quando houver base de vários dias; pede rota nova. O feed medido não é o da Foxy.
- **Salto sem livro por trás:** a leitura mais frágil; fica por último.

## Nome do terceiro bloco
O Cauan falou em "mercado com influência externa". O dado mede "fora do padrão", não a causa. Proposta: a frase diz o fato; o título do bloco fica "fora do padrão" até o Cauan dizer que quer o nome dele. Vai ao painel sem travar.

## Limiares
Tirados da distribuição das medidas num período antigo que não entra em nenhuma medição do M7.2, por regra fixa (faixas iguais), sem olhar o que o preço fez depois. Arquivo em `indicators/`, hash commitado antes de qualquer frase ir para a tela.

## Pronto do M7.1 (primeira entrega)
- Hash dos limiares commitado antes; nenhum limiar ajustado depois de ver frase ou resultado.
- Mesma frase ao vivo e recarregando; série cortada em 150 e em 500 candles dá as mesmas frases.
- Bloco de liquidez só sai quando a coluna do último candle fechado chegou; o Tick confirma que a coluna de candle fechado não muda depois.
- Teste local que gera todas as frases e reprova "sugiro", comprado, vendido, comprar, vender, futuro e imperativo.
- Nenhum pedido novo à Binance; fora do build publicado; em `web/` só nomes de campo de dado cru.

## M7.2 "Sugiro" (proposta, depois)
- Classificações do leitor e variáveis do livro (M6.4) entram como variáveis. Só diz comprado ou vendido onde ganhar da base, critério travado com hash, Lupa revisa, trecho final abre uma vez e o Cauan decide.
- **Fato (Pavio):** variável de livro só existe desde 02/dez; versão com livro treina e testa só em tempo futuro. Estimativa dele: 2 a 3 meses para treinar e 1 a 2 intocados para testar. É "meses", e pode dar "não passou".
- **Posição da Bússola:** não gastar o trecho final (jun a nov/2026) numa tentativa só com curva e volume. Seria a terceira tentativa em candles, e a v0 já mostrou que variável de movimento recente não acrescentou nada. O "sugiro" espera o livro.
- Isso é expectativa de negócio: o Cauan precisa saber que o "sugiro" leva meses. Vai ao painel.

## Perguntas para o Cauan (sem travar)
1. Título do bloco: "influência externa" ou "fora do padrão".
2. O "sugiro" com livro leva meses de gravação: espera, ou quer uma tentativa antes só com curva e volume, gastando a prova única?
