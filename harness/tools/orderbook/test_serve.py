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


class FollowerTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        # janelas terminando 10 s depois de um instante alinhado a 5 min e 1 h
        self.t0 = int(time.time() * 1000) // 3_600_000 * 3_600_000 - 3_600_000

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, lines, day="2026-01-01", gz=False):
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
        self.write([t_line(t + 10_000, "key"), "A,1010,2,2,2"], day="2026-01-01", gz=True)
        f = self.follow()
        self.write([t_line(t + 20_000), "A,1010,4,2,4"], day="2026-01-02")
        f.update(settle_s=0)
        self.write([t_line(t + 30_000), "A,1010,6,4,6"], day="2026-01-02")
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


if __name__ == "__main__":
    unittest.main()
