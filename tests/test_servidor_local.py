"""scripts/servidor_local.py: Cache-Control no-cache, tipo dos .js e nenhuma conexão recusada com muitos pedidos juntos.

Rodar: python -m unittest tests.test_servidor_local
"""
from __future__ import annotations

import socket
import sys
import threading
import unittest
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "scripts"))
import servidor_local as sl  # noqa: E402


class ServidorLocal(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.servidor = sl.criar(RAIZ / "site", 0)
        threading.Thread(target=cls.servidor.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{cls.servidor.server_address[1]}"

    @classmethod
    def tearDownClass(cls):
        cls.servidor.shutdown()
        cls.servidor.server_close()

    def test_cache_control_e_tipo(self):
        with urllib.request.urlopen(f"{self.url}/js/tabs/produtos.js") as r:
            self.assertEqual(r.headers["Cache-Control"], "no-cache")
            self.assertTrue(r.headers["Content-Type"].startswith("text/javascript"))
        with urllib.request.urlopen(f"{self.url}/data/manifest.json") as r:
            self.assertEqual(r.headers["Cache-Control"], "no-cache")
            self.assertTrue(r.headers["Content-Type"].startswith("application/json"))

    def test_revalida_com_304(self):
        with urllib.request.urlopen(f"{self.url}/js/app.js") as r:
            modificado = r.headers["Last-Modified"]
        pedido = urllib.request.Request(f"{self.url}/js/app.js", headers={"If-Modified-Since": modificado})
        with self.assertRaises(urllib.error.HTTPError) as e:
            urllib.request.urlopen(pedido)
        self.assertEqual(e.exception.code, 304)

    def test_muitos_pedidos_juntos(self):
        """O http.server puro tem fila 5: com 300 conexões abertas de uma vez, ele recusou ou derrubou 20 (26/11/2026)."""
        self.assertGreaterEqual(sl.Servidor.request_queue_size, 128)
        porta = self.servidor.server_address[1]

        def pedir(_):
            try:
                with socket.create_connection(("127.0.0.1", porta), timeout=30) as c:
                    c.sendall(b"GET /data/manifest.json HTTP/1.0\r\n\r\n")
                    resposta = b""
                    while bloco := c.recv(65536):
                        resposta += bloco
                return resposta[:15].decode()
            except OSError as e:
                return type(e).__name__

        with ThreadPoolExecutor(max_workers=300) as pool:
            respostas = list(pool.map(pedir, range(300)))
        self.assertEqual({r: respostas.count(r) for r in set(respostas)}, {"HTTP/1.0 200 OK": 300})


if __name__ == "__main__":
    unittest.main()
