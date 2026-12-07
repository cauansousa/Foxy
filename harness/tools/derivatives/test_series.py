"""Testes offline (sem rede): cd harness/tools/derivatives && python3 -m unittest"""
import tempfile
import unittest
from pathlib import Path

import series
from series import STEP, Host, Paused, collect, expected_last, last_ms_of, rows, run_once


def fake_page(points, size=3, calls=None):
    """Página como a das bolsas: as `size` mais novas com ms <= end."""
    def page(end):
        if calls is not None:
            calls.append(end)
        ok = sorted(ms for ms in points if end is None or ms <= end)[-size:]
        return [(ms, (str(ms // STEP),)) for ms in ok]
    return page


class CollectTest(unittest.TestCase):
    def test_walks_back_until_the_last_stored_point(self):
        pts = [i * STEP for i in range(1, 21)]
        calls = []
        got = collect(fake_page(pts, 3, calls), 12 * STEP, 0, STEP, False, 20 * STEP + 5)
        self.assertEqual([ms for ms, _ in got], [i * STEP for i in range(13, 21)])  # sem repetir o 12, sem pular nenhum
        self.assertLessEqual(len(calls), 4)  # para assim que alcança o que já tem

    def test_first_run_stops_at_the_floor(self):
        pts = [i * STEP for i in range(1, 21)]
        got = collect(fake_page(pts), 0, 15 * STEP, STEP, False, 20 * STEP)
        self.assertEqual([ms for ms, _ in got], [i * STEP for i in range(15, 21)])

    def test_open_candle_is_never_returned(self):
        pts = [i * STEP for i in range(1, 11)]  # o candle 10 abriu em 10*STEP e ainda está em formação
        got = collect(fake_page(pts), 0, 0, STEP, True, 10 * STEP + 60_000)
        self.assertEqual(got[-1][0], 9 * STEP)
        self.assertEqual(expected_last(STEP, True, 10 * STEP + 60_000), 9 * STEP)
        self.assertEqual(expected_last(STEP, False, 10 * STEP + 60_000), 10 * STEP)

    def test_error_in_the_middle_returns_nothing(self):
        pts = [i * STEP for i in range(1, 21)]
        inner = fake_page(pts)

        def page(end):
            if end is not None and end < 15 * STEP:
                raise OSError("rede")
            return inner(end)
        with self.assertRaises(OSError):
            collect(page, 2 * STEP, 0, STEP, False, 20 * STEP)

    def test_source_that_ignores_end_does_not_loop(self):
        calls = []
        collect(lambda end: calls.append(end) or [(20 * STEP, ("x",))], 0, 0, STEP, False, 20 * STEP)
        self.assertEqual(len(calls), 2)


class HostTest(unittest.TestCase):
    def host(self, d, get, **kw):
        return Host("x", "", d, get=get, sleep=lambda s: None, **kw)

    def test_refusal_pauses_and_the_pause_survives_restart(self):
        with tempfile.TemporaryDirectory() as d:
            calls = []

            def get(url):
                calls.append(url)
                raise Paused(120, "http 429")
            h = self.host(d, get)
            with self.assertRaises(Paused):
                h.request("/a")
            again = self.host(d, get)  # reinício
            with self.assertRaises(Paused) as c:
                again.request("/a")
            self.assertEqual(str(c.exception), "em pausa")
            self.assertEqual(len(calls), 1)  # nenhum pedido novo durante a pausa

    def test_weight_ceiling_stops_before_asking(self):
        with tempfile.TemporaryDirectory() as d:
            calls = []

            def get(url):
                calls.append(url)
                return {}, {"x-mbx-used-weight-1m": "700"}
            h = self.host(d, get, weight_ceiling=600)
            h.request("/a")
            with self.assertRaises(Paused):
                h.request("/b")
            self.assertEqual(len(calls), 1)


class FilesTest(unittest.TestCase):
    def test_round_appends_only_what_is_missing_and_marks_arrival(self):
        with tempfile.TemporaryDirectory() as d:
            pts = [i * STEP for i in range(1, 30)]
            old = dict(series.SERIES)
            series.SERIES.clear()
            series.SERIES["x-oi"] = ("x", lambda host, end: fake_page(pts, 5)(end), STEP, False, None)
            try:
                run_once({"x": None}, d, 1, lambda *_: None, t_ms=10 * STEP + 1)
                self.assertEqual(last_ms_of(Path(d) / "x-oi.csv"), 10 * STEP)
                n = run_once({"x": None}, d, 1, lambda *_: None, t_ms=10 * STEP + 2)
                self.assertEqual(n, 0)  # em dia: nada a pedir
                n = run_once({"x": None}, d, 1, lambda *_: None, t_ms=25 * STEP)  # 75 min parado: cura o buraco
                self.assertEqual(n, 15)
                lines = (Path(d) / "x-oi.csv").read_text().splitlines()
                self.assertEqual([int(x.split(",")[0]) for x in lines], [i * STEP for i in range(1, 26)])
                self.assertTrue(all(len(x.split(",")) == 3 for x in lines))
            finally:
                series.SERIES.clear()
                series.SERIES.update(old)

    def test_list_joins_the_candle_with_open_interest_at_its_close(self):
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "x-px.csv").write_text(f"{STEP},110,90,100,{2 * STEP + 5}\n{2 * STEP},120,95,105,{3 * STEP + 5}\n{3 * STEP},1,1,1,9\n")
            (Path(d) / "x-oi.csv").write_text(f"{STEP},500,7\n{2 * STEP},510,{2 * STEP + 90}\n{3 * STEP},520,{9 * STEP}\n")
            got = rows("x", days=1, data_dir=d, t_ms=5 * STEP)
            self.assertEqual(got, [[STEP, 510.0, 110.0, 90.0, 100.0, 2 * STEP + 90],  # contratos em aberto: foto do fechamento
                                   [2 * STEP, 520.0, 120.0, 95.0, 105.0, 9 * STEP]])  # chegada: a mais tardia das duas
            # o candle de 3*STEP não sai: falta a foto do fechamento dele (buraco = linha ausente)

    def test_delay_counts_only_rows_that_arrived_alone(self):
        with tempfile.TemporaryDirectory() as d:
            # dois primeiros candles vieram juntos (repreenchimento); o terceiro chegou sozinho
            (Path(d) / "x-px.csv").write_text(f"{STEP},1,1,1,999\n{2 * STEP},1,1,1,999\n{3 * STEP},1,1,1,{4 * STEP + 20_000}\n")
            (Path(d) / "x-oi.csv").write_text(f"{2 * STEP},5,999\n{3 * STEP},5,998\n{4 * STEP},5,{4 * STEP + 80_000}\n")
            self.assertEqual(series.delays("x", d), [(3 * STEP, 80.0, 20.0)])


class FeedTest(unittest.TestCase):
    def test_input_file_is_replaced_whole(self):
        import json
        import feed
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "x-px.csv").write_text(f"{STEP},110,90,100,5\n")
            (Path(d) / "x-oi.csv").write_text(f"{2 * STEP},510,6\n")
            out = Path(d) / "in.json"
            out.write_text("velho")
            old = series.now_ms
            series.now_ms = lambda: 5 * STEP
            try:
                self.assertEqual(feed.write_input(out, 1, "x", d), 1)
            finally:
                series.now_ms = old
            self.assertEqual(json.loads(out.read_text()), [[STEP, 510.0, 110.0, 90.0, 100.0, 6]])
            self.assertFalse(Path(str(out) + ".tmp").exists())


if __name__ == "__main__":
    unittest.main()
