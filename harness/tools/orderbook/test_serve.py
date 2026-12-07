"""Testes offline do modo serve (sem rede): cd harness/tools/orderbook && python3 -m unittest"""
import gzip
import tempfile
import time
import unittest
from pathlib import Path

import book
from book import Follower

M5 = 300_000


def t_line(ms, kind="delta", lo="900.00", hi="1100.00"):
    return f"T,{ms},{kind},1,999.00,1001.00,{lo},{hi}"


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        # janelas terminando 10 s depois de um instante alinhado a 5 min e 1 h
        self.t0 = int(time.time() * 1000) // 3_600_000 * 3_600_000 - 3_600_000

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, lines, day="2099-01-01", gz=False):
        path = self.dir / f"book-{day}.csv{'.gz' if gz else ''}"
        opener = gzip.open if gz else open
        with opener(path, "at") as f:
            f.write("\n".join(lines) + "\n")

    def follow(self):
        f = Follower(self.dir)
        f.update(settle_s=0)
        return f

    def cols(self, f, interval="5m"):
        return f.aggs[interval].columns(f.state, 0, 1 << 62)


class FollowerTest(Base):
    def test_column_is_the_mean_of_the_window_ends(self):
        t = self.t0
        self.write([
            t_line(t + 10_000, "key"), "A,1010,4,4,4", "B,990,2,2,2",
            t_line(t + 20_000), "A,1010,0,0,4",  # parede some
            t_line(t + 30_000),  # nada muda
            t_line(t + 40_000), "A,1010,8,0,8",
        ])
        (c,) = self.cols(self.follow())
        self.assertEqual(c["t"], t)
        self.assertEqual(c["asks"], [[1010, 3.0]])  # (4 + 0 + 0 + 8) / 4
        self.assertEqual(c["bids"], [[990, 2.0]])  # ficou igual nas 4 janelas
        self.assertEqual(c["coverage"], round(4 * 10 / 300, 4))

    def test_window_ending_on_the_boundary_belongs_to_the_candle_that_ends_there(self):
        t = self.t0
        self.write([t_line(t + M5, "key"), "A,1010,1,1,1", t_line(t + M5 + 10_000), "A,1010,3,1,3"])
        a, b = self.cols(self.follow())
        self.assertEqual((a["t"], a["asks"]), (t, [[1010, 1.0]]))
        self.assertEqual((b["t"], b["asks"]), (t + M5, [[1010, 3.0]]))

    def test_candle_without_windows_is_not_sent_and_hole_does_not_carry_old_book(self):
        t = self.t0
        self.write([
            t_line(t + 10_000, "key"), "A,1010,5,5,5",
            f"H,{t + 15_000},fluxo caiu",
            t_line(t + 2 * M5 + 10_000),  # mudança sem base, depois do buraco: ignorada
            "A,1020,9,0,9",
            t_line(t + 2 * M5 + 20_000, "key"), "A,1030,7,7,7",
        ])
        f = self.follow()
        a, b = self.cols(f)
        self.assertEqual([a["t"], b["t"]], [t, t + 2 * M5])  # o candle do meio não existe
        self.assertEqual(b["asks"], [[1030, 7.0]])  # nem a parede de antes do buraco, nem a mudança sem base
        self.assertEqual(b["coverage"], round(10 / 300, 4))

    def test_hole_in_the_middle_of_a_candle_keeps_the_windows_before_it(self):
        # Achado 39.1 da Lupa: 3 janelas, buraco, 2 janelas. O que foi gravado antes do buraco conta inteiro.
        t = self.t0
        self.write([
            t_line(t + 10_000, "key"), "A,1010,100,100,100", "B,990,100,100,100",
            t_line(t + 20_000),
            t_line(t + 30_000),
            f"H,{t + 35_000},fluxo caiu",
            t_line(t + 100_000, "key"), "A,1010,100,100,100", "B,990,50,50,50", "A,1020,10,10,10",
            t_line(t + 110_000),
        ])
        f = self.follow()
        for interval in ("5m", "1h"):
            (c,) = self.cols(f, interval)
            self.assertEqual(c["asks"], [[1010, 100.0], [1020, 4.0]])  # 1020: (0 + 0 + 0 + 10 + 10) / 5
            self.assertEqual(c["bids"], [[990, 80.0]])  # (100 * 3 + 50 * 2) / 5

    def test_band_that_vanished_during_a_hole_still_counts_for_the_windows_before(self):
        t = self.t0
        self.write([
            t_line(t + 10_000, "key"), "A,1010,60,60,60",
            f"H,{t + 15_000},fluxo caiu",
            t_line(t + 50_000, "key"), "A,1030,1,1,1",
            t_line(t + 60_000),
        ])
        (c,) = self.cols(self.follow())
        self.assertEqual(c["asks"], [[1010, 20.0], [1030, round(2 / 3, 5)]])

    def test_key_window_removes_bands_it_does_not_list(self):
        t = self.t0
        self.write([t_line(t + 10_000, "key"), "A,1010,5,5,5", "A,1020,1,1,1", t_line(t + 20_000, "key"), "A,1020,1,1,1"])
        (c,) = self.cols(self.follow())
        self.assertEqual(c["asks"], [[1010, 2.5], [1020, 1.0]])

    def test_only_the_range_complete_for_the_whole_candle_is_sent(self):
        t = self.t0
        self.write([
            t_line(t + 10_000, "key", "900.00", "1100.00"), "A,1010,1,1,1", "A,1080,1,1,1", "B,900,1,1,1",
            t_line(t + 20_000, "delta", "950.00", "1050.00"),
        ])
        (c,) = self.cols(self.follow())
        self.assertEqual((c["lo"], c["hi"]), (950.0, 1050.0))
        self.assertEqual((c["bids"], c["asks"]), ([], [[1010, 1.0]]))

    def test_one_hour_columns_and_from_filter(self):
        t = self.t0
        self.write([t_line(t + 10_000, "key"), "A,1010,2,2,2", t_line(t + 3_600_000 + 10_000), "A,1010,6,2,6"])
        f = self.follow()
        a, b = self.cols(f, "1h")
        self.assertEqual([(a["t"], a["asks"]), (b["t"], b["asks"])], [(t, [[1010, 2.0]]), (t + 3_600_000, [[1010, 6.0]])])
        self.assertEqual([c["t"] for c in f.aggs["1h"].columns(f.state, t + 3_600_000, 1 << 62)], [t + 3_600_000])

    def test_reads_incrementally_and_across_days_including_compressed(self):
        t = self.t0
        self.write([t_line(t + 10_000, "key"), "A,1010,2,2,2"], day="2099-01-01", gz=True)
        f = self.follow()
        self.write([t_line(t + 20_000), "A,1010,4,2,4"], day="2099-01-02")
        f.update(settle_s=0)
        self.write([t_line(t + 30_000), "A,1010,6,4,6"], day="2099-01-02")
        f.update(settle_s=0)
        (c,) = self.cols(f)
        self.assertEqual(c["asks"], [[1010, 4.0]])  # (2 + 4 + 6) / 3, sem contar nada duas vezes

    def test_half_written_last_window_waits(self):
        t = self.t0
        self.write([t_line(t + 10_000, "key"), "A,1010,2,2,2", t_line(t + 20_000), "A,1010,4,2,4"])
        f = Follower(self.dir)
        f.update(settle_s=3600)  # arquivo "ainda crescendo": a última janela fica de fora
        self.assertEqual(self.cols(f)[0]["asks"], [[1010, 2.0]])
        f.update(settle_s=0)
        self.assertEqual(self.cols(f)[0]["asks"], [[1010, 3.0]])

    def test_now_is_null_when_old_or_in_a_hole(self):
        old = self.t0
        self.write([t_line(old + 10_000, "key"), "A,1010,2,2,2"])
        self.assertIsNone(self.follow().liquidity("5m", 0, 1 << 62)["now"])
        fresh = int(time.time() * 1000)
        self.write([t_line(fresh, "key"), "A,1010,3,3,3", "B,990,1,1,1"])
        f = Follower(self.dir)
        f.update(settle_s=0)
        out = f.liquidity("5m", 0, 1 << 62)
        self.assertEqual(out["now"]["asks"], [[1010, 3.0]])
        self.assertEqual((out["band"], out["unit"]), (book.BAND, "BTC"))
        self.write([f"H,{fresh + 1},fluxo caiu"])
        f.update(settle_s=0)
        self.assertIsNone(f.liquidity("5m", 0, 1 << 62)["now"])


def p_line(ms, bid, ask, kind="delta", lo="99000.00", hi="101000.00"):
    return f"T,{ms},{kind},1,{bid},{ask},{lo},{hi}"


class NearTest(Base):
    """Totais perto do preço: 0,4% de 100000 são 400, então contam as faixas de 99600 a 100390."""

    def test_totals_follow_the_price_of_each_window_and_skip_windows_that_do_not_fit(self):
        t = self.t0
        self.write([
            p_line(t + 10_000, "99999.00", "100001.00", "key"),
            "B,99590,100,100,100", "B,99600,2,2,2", "B,99990,1,1,1",  # 99590 fica fora por uma faixa
            "A,100000,4,4,4", "A,100390,8,8,8", "A,100400,100,100,100",  # 100400 também
            p_line(t + 20_000, "99989.00", "99991.00"),  # preço desce 10: a janela anda junto
            "A,99990,5,5,5",
            p_line(t + 30_000, "99999.00", "100001.00", lo="99700.00"),  # a distância não cabe: fica fora da conta
        ])
        (c,) = self.cols(self.follow())
        # janela 1: compra 2+1, venda 4+8. Janela 2 (99590.04 a 100389.96): compra 100+2+1? Não: 99590 começa
        # abaixo do limite; compra 2+1, venda 5+4 (100390 termina acima do limite).
        self.assertEqual(c["near"], {"pct": 0.4, "coverage": round(2 * 10 / 300, 4), "bids": 3.0, "asks": 10.5})
        self.assertEqual(c["coverage"], round(3 * 10 / 300, 4))

    def test_no_window_fits_gives_null(self):
        t = self.t0
        self.write([p_line(t + 10_000, "99999.00", "100001.00", "key", lo="99900.00"), "B,99990,1,1,1"])
        (c,) = self.cols(self.follow())
        self.assertIsNone(c["near"])


class ClosedColumnTest(Base):
    """Pedido da Lupa (rodada 4): a coluna de um candle fechado não muda depois. Teste, não confirmação."""

    def first_candle(self):
        t = self.t0
        return [
            p_line(t + 10_000, "99999.00", "100001.00", "key"), "B,99900,2,2,2", "A,100100,4,4,4",
            p_line(t + 20_000, "99999.00", "100001.00"), "A,100100,6,4,6",
            f"H,{t + 25_000},fluxo caiu",  # buraco no meio do candle (39.1)
            p_line(t + 200_000, "99979.00", "99981.00", "key"), "B,99900,3,3,3", "A,100200,1,1,1",
            p_line(t + M5, "99979.00", "99981.00"), "B,99900,5,3,5",  # janela que termina na virada: é deste candle
        ]

    def test_column_is_open_until_a_window_of_the_next_candle_arrives(self):
        self.write(self.first_candle())
        (c,) = self.cols(self.follow())
        self.assertFalse(c["closed"])

    def test_closed_column_never_changes(self):
        t = self.t0
        self.write(self.first_candle() + [p_line(t + M5 + 10_000, "99979.00", "99981.00")])
        live = self.follow()
        frozen = self.cols(live)[0]
        self.assertTrue(frozen["closed"])
        self.assertEqual(frozen["t"], t)
        self.assertEqual(frozen["bids"], [[99900, 3.0]])  # (2 + 2 + 3 + 5) / 4
        later = [
            [p_line(t + M5 + 20_000, "99979.00", "99981.00"), "B,99900,0,0,5", "A,100100,9,0,9"],  # mesmas faixas mudam
            [f"H,{t + M5 + 25_000},fluxo caiu"],
            [p_line(t + M5 + 60_000, "99500.00", "99502.00", "key", lo="99300.00", hi="100050.00"), "B,99400,7,7,7"],  # outro trecho
            [p_line(t + 2 * M5 + 10_000, "99500.00", "99502.00", lo="99300.00", hi="100050.00"), "B,99900,1,0,1"],
            [p_line(t + 3_600_000 + 10_000, "99500.00", "99502.00", "key", lo="99300.00", hi="100050.00"), "A,99600,2,2,2"],
        ]
        for i, lines in enumerate(later):
            self.write(lines, day="2099-01-01" if i < 3 else "2099-01-02")  # inclui a troca de arquivo
            live.update(settle_s=0)
            self.assertEqual(self.cols(live)[0], frozen, f"mudou depois do passo {i}")
            self.assertEqual(self.cols(self.follow())[0], frozen, f"recarregando difere depois do passo {i}")
        # o mesmo na hora cheia, e com o servidor reiniciado
        hour = self.cols(live, "1h")[0]
        self.assertTrue(hour["closed"])
        self.assertEqual(self.cols(self.follow(), "1h")[0], hour)
        # todo candle já fechado é igual ao vivo e recarregando
        closed = [c for c in self.cols(live) if c["closed"]]
        self.assertEqual(closed, [c for c in self.cols(self.follow()) if c["closed"]])
        self.assertEqual(len(closed), 3)

    def test_reading_from_the_middle_of_the_recording_drops_the_candle_cut_by_the_file_change(self):
        # O servidor só lê os dias que cabem nas colunas guardadas. A janela das 00:00:00 fica no arquivo
        # do dia novo e fecha o candle das 23:55: quem começa a ler ali não pode entregar esse candle pela metade.
        day = 86_400_000
        d2 = int(time.time() * 1000) // day * day - day  # 00:00 UTC de ontem
        name = lambda ms: time.strftime("%Y-%m-%d", time.gmtime(ms / 1000))  # noqa: E731
        self.write([p_line(d2 - 20_000, "99999.00", "100001.00", "key"), "B,99900,2,2,2",
                    p_line(d2 - 10_000, "99999.00", "100001.00"), "B,99900,4,2,4"], day=name(d2 - 1))
        self.write([p_line(d2, "99999.00", "100001.00", "key"), "B,99900,9,9,9",
                    p_line(d2 + 10_000, "99999.00", "100001.00"), "B,99900,1,1,9",
                    p_line(d2 + M5 + 10_000, "99999.00", "100001.00")], day=name(d2))
        whole = self.follow()
        late = Follower(self.dir)
        late.day = name(d2)  # como se o dia anterior já não coubesse
        for agg in late.aggs.values():
            agg.skip_before = d2
        late.update(settle_s=0)
        self.assertEqual([c["t"] for c in self.cols(whole)], [d2 - M5, d2, d2 + M5])
        self.assertEqual(self.cols(whole)[0]["bids"], [[99900, 5.0]])  # (2 + 4 + 9) / 3
        self.assertEqual(self.cols(late), self.cols(whole)[1:])


if __name__ == "__main__":
    unittest.main()
