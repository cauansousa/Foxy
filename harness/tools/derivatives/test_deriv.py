"""Testes offline (sem rede): cd harness/tools/derivatives && python3 -m unittest"""
import json
import tempfile
import time
import unittest
from pathlib import Path

import deriv
from deriv import Budget, Paused, Writer, last_stats, liquidation_row, next_tick, stats_limit, stats_rows


class StatsTest(unittest.TestCase):
    def test_only_new_points_are_written_in_order(self):
        body = [{"timestamp": 600_000, "longAccount": "0.6", "shortAccount": "0.4", "longShortRatio": "1.5"},
                {"timestamp": 300_000, "longAccount": "0.7", "shortAccount": "0.3", "longShortRatio": "2.3"},
                {"timestamp": 900_000, "longAccount": "0.5", "shortAccount": "0.5", "longShortRatio": "1.0"}]
        rows, last = stats_rows("global", body, 300_000, 912_345)
        self.assertEqual(rows, ["R,global,600000,0.6,0.4,1.5,912345", "R,global,900000,0.5,0.5,1.0,912345"])  # último campo: hora de chegada (73.1)
        self.assertEqual(last, 900_000)
        self.assertEqual(stats_rows("global", body, last, 999_999), ([], 900_000))  # pedir de novo não duplica

    def test_limit_covers_the_gap_since_the_last_point(self):
        five = 300_000
        self.assertEqual(stats_limit(0, 10**12), 500)  # primeira vez: o máximo
        self.assertEqual(stats_limit(10 * five, 11 * five + 25_000), 3)  # em dia
        self.assertEqual(stats_limit(10 * five, 70 * five), 62)  # depois de 5 h parado: repreenche num pedido só
        self.assertEqual(stats_limit(10 * five, 5000 * five), 500)  # parado demais: o máximo, o resto é buraco

    def test_restart_does_not_rewrite_what_is_on_disk(self):
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "deriv-2026-12-03.csv").write_text("R,global,300000,1,1,1\nR,taker,600000,1,1,1,650000\nO,1,2\n")
            (Path(d) / "deriv-2026-12-04.csv").write_text("H,5,x\nR,global,900000,1,1,1\n")
            last = last_stats(d)
            self.assertEqual((last["global"], last["taker"], last["oi"]), (900_000, 600_000, 0))


class RowsTest(unittest.TestCase):
    def test_liquidation_row(self):
        ev = {"e": "forceOrder", "E": 1700000000123, "o": {"s": "BTCUSDT", "S": "SELL", "o": "LIMIT", "f": "IOC", "q": "0.014",
              "p": "9910", "ap": "9915.5", "X": "FILLED", "l": "0.014", "z": "0.014", "T": 1700000000100}}
        self.assertEqual(liquidation_row(ev), "L,1700000000123,1700000000100,SELL,9910,9915.5,0.014,0.014,FILLED")

    def test_after_sleep_restarts_from_now_without_burst(self):
        self.assertEqual(next_tick(100, 60, 130), 160)  # em dia: mantém a grade
        self.assertEqual(next_tick(100, 60, 5000), 5060)  # dormiu: um pedido só, a partir de agora


class BudgetTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.state = Path(self.tmp.name) / "state.json"
        self.calls = []

    def tearDown(self):
        self.tmp.cleanup()

    def budget(self, answers):
        def get(path):
            self.calls.append(path)
            a = answers.pop(0)
            if isinstance(a, Exception):
                raise a
            return a
        return Budget(self.state, get)

    def test_ceiling_stops_requests_for_a_minute(self):
        b = self.budget([({"ok": 1}, deriv.IP_WEIGHT_CEILING), ({"ok": 2}, 1)])
        self.assertEqual(b.request("/a"), {"ok": 1})
        with self.assertRaises(Paused):
            b.request("/b")
        self.assertEqual(self.calls, ["/a"])  # o segundo pedido não saiu
        self.assertGreater(b.not_before, time.time() + 50)

    def test_ban_pause_survives_restart(self):
        b = self.budget([Paused(900, "http 418")])
        with self.assertRaises(Paused):
            b.request("/a")
        again = self.budget([({"ok": 1}, 1)])  # processo novo, mesmo arquivo de estado
        with self.assertRaises(Paused):
            again.request("/a")
        self.assertEqual(self.calls, ["/a"])
        self.assertGreater(json.loads(self.state.read_text())["not_before"], time.time() + 800)

    def test_network_errors_wait_longer_each_time_and_success_resets(self):
        b = self.budget([OSError(), OSError(), ({"ok": 1}, None)])
        with self.assertRaises(OSError):
            b.request("/a")
        first = b.not_before - time.time()
        b.not_before = 0
        with self.assertRaises(OSError):
            b.request("/a")
        self.assertGreater(b.not_before - time.time(), first * 1.5)
        b.not_before = 0
        b.request("/a")
        self.assertEqual(b.failures, 0)


class WriterTest(unittest.TestCase):
    def test_closed_days_are_compressed_and_nothing_is_lost(self):
        import gzip
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "deriv-2020-01-01.csv").write_text("O,1,2\n")
            w = Writer(d)
            w.line("O,3,4")
            self.assertFalse((Path(d) / "deriv-2020-01-01.csv").exists())
            self.assertEqual(gzip.open(Path(d) / "deriv-2020-01-01.csv.gz", "rt").read(), "O,1,2\n")
            self.assertEqual(len(list(Path(d).glob("deriv-*.csv"))), 1)


if __name__ == "__main__":
    unittest.main()
