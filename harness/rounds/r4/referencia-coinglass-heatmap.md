# Referência: heatmap de liquidações (coinglass.com/LiquidationHeatMap/BTC), lido em 07/12/2026

- Eixos: tempo → direita, preço ↑. Cada coluna = estimativa naquele instante; dá para ver quando a zona nasceu e quando foi varrida.
- Acima do fechamento = liquidação de vendidos (só dispara se subir); abaixo = de comprados.
- Cor = intensidade estimada, relativa à janela (mais claro = maior). Paleta padrão Viridis; opção de 2 cores (vendidos acima / comprados abaixo).
- Filtro de intensidade (piso e teto, mostra o valor absoluto do corte).
- Janelas: 12h, 24h (padrão), 3d, 7d, 30d, 90d, 180d, 1a. Largura da coluna cresce com a janela (3d=15min, 7d=30min, 30d=2h, 1a≈1d).
- Sobreposições: candles/linha/oculto; preço atual tracejado; painel lateral "mapa de liquidação" (barras da última coluna + curvas acumuladas: vendidos para cima, comprados para baixo); "níveis-chave" (maior acima/abaixo numa janela ±1/3/5%) com distância; lentes Heat/Bands/Blocks/Walls/Levels; vários períodos lado a lado e confluência entre janelas; ferramenta de caixa que soma acima/abaixo.
- Varredura: quando o preço atravessa, a faixa termina naquela coluna; pavio parcial só enfraquece.
- Método declarado: estimado a partir do OI de cada bolsa e alavancagens comuns (tiers não publicados). Modelo 3 (longo prazo) agrega Binance, OKX, Bybit, Bitget, Hyperliquid. Não são ordens paradas.
- Uso declarado: liquidação em massa vira ordem a mercado → preço acelera ao chegar; grandes players empurram para pegar a liquidez e revertem. Mas nem sempre varre; confluência entre janelas (3d,7d,30d) pesa mais.
- API oficial paga: só plano Professional (US$ 699/mês). Site é grátis para ver.
