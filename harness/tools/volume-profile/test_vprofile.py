"""Testes offline (sem rede, dado inventado): cd harness/tools/volume-profile && python3 -m unittest"""
import tempfile
import time
import unittest
from pathlib import Path

import vprofile as vp

DAY = 86400


class SpreadTest(unittest.TestCase):
    def spread(self, low, high, vol):
        bands = {}
        vp.spread(bands, low, high, vol)
        return bands

    def test_inside_one_band_goes_whole(self):
        self.assertEqual(self.spread(1001, 1009.99, 3), {1000: 3})
        self.assertEqual(self.spread(1005, 1005, 2), {1000: 2})

    def test_crossing_is_shared_by_the_price_covered_in_each_band(self):
        b = self.spread(1005, 1025, 4)  # 5 em 1000, 10 em 1010, 5 em 1020
        self.assertEqual({k: round(v, 9) for k, v in b.items()}, {1000: 1, 1010: 2, 1020: 1})

    def test_volume_is_conserved_and_no_empty_band_at_the_edge(self):
        b = self.spread(990, 1010, 6)  # a máxima cai exatamente no início de uma faixa
        self.assertEqual({k: round(v, 9) for k, v in b.items()}, {990: 3, 1000: 3})
        self.assertAlmostEqual(sum(self.spread(1003.37, 1481.02, 7.5).values()), 7.5)

    def test_zero_volume_adds_nothing(self):
        self.assertEqual(self.spread(1000, 1100, 0), {})


class CacheTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        vp.DATA = Path(self.tmp.name)
        self.now = 1_800_000_000 // DAY * DAY + 3600  # 01:00 UTC de um dia qualquer
        self.days = [vp.day_str(self.now - i * DAY) for i in range(6, -1, -1)]

    def tearDown(self):
        self.tmp.cleanup()

    def kline(self, day, second, low, high, vol, micro=False):
        t = vp.day_start_ms(day) + second * 1000
        return [str(t * 1000 if micro else t), "0", str(high), str(low), "0", str(vol)]

    def test_candles_are_never_counted_twice_and_microseconds_are_understood(self):
        d = vp.load_day(self.days[-1])
        rows = [self.kline(self.days[-1], 0, 1000, 1001, 1), self.kline(self.days[-1], 1, 1000, 1001, 2, micro=True)]
        vp.add_klines(d, rows)
        vp.add_klines(d, rows)  # a mesma resposta de novo (reinício, sobreposição de pedidos)
        self.assertEqual((d["bands"], d["seconds"]), ({1000: 3.0}, 2))
        vp.save_day(d)
        again = vp.load_day(self.days[-1])
        self.assertEqual((again["bands"], again["last_open_ms"]), ({1000: 3.0}, vp.day_start_ms(self.days[-1]) + 1000))

    def test_windows_day_and_week_missing_and_approx(self):
        for i, day in enumerate(self.days[1:-1]):  # o dia mais antigo fica sem dado
            d = vp.load_day(day)
            d.update(bands={1000: 1.0, 1010 + 10 * i: 2.0}, seconds=86400, complete=True, exact=i != 0)
            vp.save_day(d)
        today = vp.load_day(self.days[-1])
        vp.add_klines(today, [self.kline(self.days[-1], 3590, 1000, 1001, 5)])
        vp.save_day(today)
        w = vp.windows(now=self.now)
        self.assertEqual((w["band"], w["unit"], w["source"], w["tz"]), (10, "BTC", "binance-spot", "UTC"))
        self.assertEqual(w["day"], {"from": vp.day_start_ms(self.days[-1]), "to": w["t"], "total": 5.0, "bands": [[1000, 5.0]]})
        self.assertFalse(w["stale"])
        self.assertEqual(w["week"]["days"], self.days)
        self.assertEqual(w["week"]["missing"], [self.days[0]])
        self.assertEqual(w["week"]["approx"], [self.days[1], self.days[-1]])
        self.assertEqual(w["week"]["bands"][0], [1000, 10.0])  # 5 dias fechados x 1 + 5 de hoje
        self.assertEqual(w["week"]["total"], 20.0)
        self.assertEqual(w["week"]["from"], vp.day_start_ms(self.days[0]))

    def test_stale_when_today_is_old_or_empty(self):
        self.assertTrue(vp.windows(now=self.now)["stale"])
        self.assertEqual(vp.windows(now=self.now)["week"]["missing"], self.days)
        today = vp.load_day(self.days[-1])
        vp.add_klines(today, [self.kline(self.days[-1], 0, 1000, 1001, 5)])  # 1 h atrás
        vp.save_day(today)
        self.assertTrue(vp.windows(now=self.now)["stale"])


class BudgetTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        vp.DATA = Path(self.tmp.name)
        self.real = (vp.rest, vp.time.sleep, vp.fill_from_archive)
        vp.time.sleep = lambda _s: None
        self.calls = []

    def tearDown(self):
        vp.rest, vp.time.sleep, vp.fill_from_archive = self.real
        self.tmp.cleanup()

    def test_weight_is_read_before_each_batch_and_blocks_above_the_ceiling(self):
        used = [0]

        def rest(path):
            self.calls.append(path.split("?")[0])
            return ([] if "klines" in path else {}), used[0]

        vp.rest = rest
        api = vp.Api({}, lambda _t: None)
        for _ in range(vp.BATCH + 1):
            api.klines(0)
        self.assertEqual(self.calls.count("/api/v3/time"), 2)  # uma leitura por lote
        self.assertEqual(self.calls.index("/api/v3/time"), 0)
        used[0] = vp.IP_WEIGHT_CEILING
        api.left = 0
        with self.assertRaises(vp.Paused):
            api.klines(0)
        self.assertNotEqual(self.calls[-1], "/api/v3/klines")  # o pedido de candles nem saiu

    def test_restart_does_not_refetch_and_backoff_survives_restart(self):
        now = time.time()
        days = [vp.day_str(now - i * DAY) for i in range(6, 0, -1)]
        for day in days:
            d = vp.load_day(day)
            d.update(bands={1000: 1.0}, seconds=86400, complete=True, exact=True)
            vp.save_day(d)
        vp.fill_from_archive = lambda day: self.fail(f"baixou {day} de novo")

        def rest(path):
            self.calls.append(path)
            raise vp.Paused(600, "http 429")

        vp.rest = rest
        vp.sync(vp.load_state(), lambda _t: None)
        self.assertEqual(len(self.calls), 1)  # só hoje foi tentado, e parou no primeiro aviso
        vp.sync(vp.load_state(), lambda _t: None)  # "reinício": estado relido do disco
        self.assertEqual(len(self.calls), 1)  # em pausa: nenhum pedido novo


if __name__ == "__main__":
    unittest.main()
