"""Testes offline do livro local (sem rede): python3 -m unittest discover harness/tools/orderbook"""
import unittest

from book import Book, check_compare, units


def snap(last_id, bids, asks):
    return {"lastUpdateId": last_id, "bids": [[p, q] for p, q in bids], "asks": [[p, q] for p, q in asks]}


def ev(first, last, bids=(), asks=()):
    return {"e": "depthUpdate", "U": first, "u": last, "b": [list(x) for x in bids], "a": [list(x) for x in asks]}


def qty(book, side, price):
    return book.side[side].get(units(price, 2), 0)


class RefreshTest(unittest.TestCase):
    def synced_book(self):
        """Livro completo de 90 a 110, em dia no evento 100, com uma parede de venda em 109."""
        b, t = Book(), set()
        b.load_snapshot(snap(100, [("99.00", "1"), ("90.00", "1")], [("101.00", "1"), ("109.00", "50"), ("110.00", "1")]), t, keep_range=False)
        return b, t

    def test_cancel_outside_new_photo_during_refresh_is_not_lost(self):
        # Achado M1 da Lupa: a foto nova (número 105) cobre só 95..105. A parede em 109 é cancelada
        # no evento 103, que chega DEPOIS da foto porque ficou na fila durante o pedido.
        b, t = self.synced_book()
        b.refresh(snap(105, [("99.00", "2"), ("95.00", "1")], [("101.00", "3"), ("105.00", "1")]), [], t)
        self.assertEqual((b.lo, b.hi), (9000, 11000))  # o trecho antigo continua declarado completo
        b.apply_event(ev(101, 103, asks=[("109.00", "0"), ("101.00", "7")]), t)
        self.assertEqual(qty(b, "A", "109.00"), 0)  # fora da foto: o evento velho vale
        self.assertEqual(qty(b, "A", "101.00"), units("3", 8))  # dentro da foto: a foto é mais nova
        b.apply_event(ev(104, 106, asks=[("101.00", "4")]), t)  # atravessa a foto: vale inteiro
        self.assertEqual(qty(b, "A", "101.00"), units("4", 8))
        b.apply_event(ev(107, 108, asks=[("109.00", "5"), ("102.00", "9")]), t)
        self.assertEqual(qty(b, "A", "109.00"), units("5", 8))
        self.assertEqual(qty(b, "A", "102.00"), units("9", 8))
        self.assertIsNone(b.floor)
        self.assertEqual(b.update_id, 108)

    def test_events_already_applied_after_the_photo_are_reapplied(self):
        # O fluxo já estava no 108 quando a foto 105 chegou: o que veio depois dela volta por cima.
        b, t = self.synced_book()
        recent = [ev(101, 104, asks=[("101.00", "2")]), ev(105, 108, asks=[("101.00", "6"), ("109.00", "0")])]
        for e in recent:
            b.apply_event(e, t)
        b.refresh(snap(105, [("99.00", "2"), ("95.00", "1")], [("101.00", "3"), ("105.00", "1")]), recent, t)
        self.assertEqual(qty(b, "A", "101.00"), units("6", 8))
        self.assertEqual(qty(b, "A", "109.00"), 0)
        self.assertEqual(b.update_id, 108)

    def test_band_totals_follow_the_levels(self):
        b, t = self.synced_book()
        b.refresh(snap(105, [("99.00", "2"), ("95.00", "1")], [("101.00", "3"), ("105.00", "1")]), [], t)
        b.apply_event(ev(101, 103, asks=[("109.00", "0")]), t)
        for s in "BA":
            totals = {}
            for price, q in b.side[s].items():
                band = price // 1000 * 10
                totals[band] = totals.get(band, 0) + q
            self.assertEqual({k: v for k, v in b.bands[s].items() if v}, totals)

    def test_first_sync_drops_what_the_photo_does_not_cover(self):
        b, t = self.synced_book()
        b.load_snapshot(snap(200, [("99.00", "1"), ("97.00", "1")], [("101.00", "1"), ("103.00", "1")]), t, keep_range=False)
        self.assertEqual((b.lo, b.hi), (9700, 10300))
        self.assertEqual(qty(b, "A", "109.00"), 0)
        self.assertEqual(b.update_id, 200)


class CheckTest(unittest.TestCase):
    """Achado M8 da Lupa: a conferência tem de enxergar o nível que o livro local tem e a foto não traz."""

    def book(self):
        b, t = Book(), set()
        b.load_snapshot(snap(100, [("99.00", "1"), ("95.00", "2"), ("90.00", "1")],
                             [("101.00", "1"), ("105.00", "50"), ("109.00", "3"), ("110.00", "1")]), t, keep_range=False)
        return b

    def chk(self, last_id, bids, asks, later=()):
        s = snap(last_id, bids, asks)
        levels = [(side, units(p, 2), units(q, 8)) for side, key in (("B", "bids"), ("A", "asks")) for p, q in s[key]]
        return {"id": last_id, "levels": levels, "later": {(side, units(p, 2)) for side, p in later}}

    def test_ghost_inside_the_photo_range_is_counted_and_removed(self):
        b, touched = self.book(), set()
        # a foto vai de 95 a 109 e não traz a venda de 50 em 105: ordem fantasma no livro local
        c = self.chk(100, [("99.00", "1"), ("95.00", "2")], [("101.00", "1"), ("109.00", "3")])
        self.assertEqual(check_compare(b, c, touched), (4, 0, 0, 1))
        self.assertEqual(qty(b, "A", "105.00"), 0)
        self.assertEqual(b.bands["A"][100], units("1", 8) + units("3", 8))  # a faixa perde só a fantasma
        self.assertIn(("A", 100), touched)  # a mudança sai na próxima janela gravada
        self.assertEqual(check_compare(b, c, set()), (4, 0, 0, 0))  # conferindo de novo: limpo

    def test_levels_outside_the_photo_range_are_not_ghosts(self):
        b = self.book()
        c = self.chk(100, [("99.00", "1"), ("95.00", "2")], [("101.00", "1"), ("105.00", "50"), ("109.00", "3")])
        self.assertEqual(check_compare(b, c, set()), (5, 0, 0, 0))  # 90 e 110 ficam fora do alcance da foto
        self.assertEqual((qty(b, "B", "90.00"), qty(b, "A", "110.00")), (units("1", 8), units("1", 8)))

    def test_level_posted_after_the_photo_is_not_a_ghost(self):
        b = self.book()
        b.apply_event(ev(101, 102, asks=[("103.00", "9")]), set())
        c = self.chk(100, [("99.00", "1"), ("95.00", "2")], [("101.00", "1"), ("105.00", "50"), ("109.00", "3")],
                     later=[("A", "103.00")])
        self.assertEqual(check_compare(b, c, set()), (5, 0, 0, 0))
        self.assertEqual(qty(b, "A", "103.00"), units("9", 8))

    def test_wrong_quantity_is_counted_and_fixed_unless_it_changed_later(self):
        b = self.book()
        c = self.chk(100, [("99.00", "4"), ("95.00", "7")], [("101.00", "1"), ("105.00", "50"), ("109.00", "3")],
                     later=[("B", "95.00")])
        self.assertEqual(check_compare(b, c, set()), (3, 1, 1, 0))
        self.assertEqual(qty(b, "B", "99.00"), units("4", 8))  # consertado pela foto
        self.assertEqual(qty(b, "B", "95.00"), units("2", 8))  # mudou depois da foto: o fluxo manda


if __name__ == "__main__":
    unittest.main()
