"""Servidor local do painel (correção de 26/11/2026). Use no lugar de `python -m http.server`.

Por que existe: o `http.server` puro tem dois problemas para este painel, os dois vistos na aba Cestas & Marcas.
1. Não manda Cache-Control. O navegador guarda os arquivos por um tempo calculado pela idade deles, e o Ctrl+F5 só ignora o
   cache do que carrega junto com a página. Os módulos de uma aba (tabs/produtos.js, vazamento_textos.js) e os JSONs dela
   são pedidos depois, no clique, e podem vir do cache numa versão antiga, misturada com o resto já novo. Aqui todo arquivo
   vai com "Cache-Control: no-cache": o navegador pode guardar, mas confere com o servidor antes de usar (resposta 304,
   barata quando nada mudou).
2. A fila de conexões é de 5. Quando a página pede muitos arquivos ao mesmo tempo, o Windows recusa as que passam disso
   (net::ERR_CONNECTION_REFUSED). Aqui a fila é de 128.
Também fixa o tipo dos .js (text/javascript): no Windows, o registro às vezes dá text/plain, e o navegador recusa o módulo.

Uso, na raiz do repositório:
    python scripts/servidor_local.py            # http://localhost:8000, pasta site
    python scripts/servidor_local.py --porta 8001 --pasta <outra pasta>
"""
from __future__ import annotations

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RAIZ_REPO = Path(__file__).resolve().parents[1]
FILA = 128


class Arquivos(SimpleHTTPRequestHandler):
    """Arquivos estáticos com Cache-Control: no-cache e o tipo certo para JS e JSON."""

    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".json": "application/json",
        ".css": "text/css",
    }

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_request(self, code="-", size="-") -> None:  # só os erros no terminal; os 200 e 304 poluem
        try:
            erro = int(code) >= 400
        except (TypeError, ValueError):
            erro = False
        if erro:
            super().log_request(code, size)


class Servidor(ThreadingHTTPServer):
    request_queue_size = FILA
    daemon_threads = True


def criar(pasta: Path, porta: int, host: str = "127.0.0.1") -> Servidor:
    """O servidor pronto (sem rodar). porta 0 escolhe uma livre (os testes usam)."""
    return Servidor((host, porta), partial(Arquivos, directory=str(pasta)))


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--porta", type=int, default=8000)
    p.add_argument("--pasta", type=Path, default=RAIZ_REPO / "site")
    a = p.parse_args()
    servidor = criar(a.pasta.resolve(), a.porta)
    print(f"Painel em http://localhost:{servidor.server_address[1]} (pasta {a.pasta}); Ctrl+C para parar.")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        servidor.server_close()


if __name__ == "__main__":
    main()
