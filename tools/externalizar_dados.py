#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Tira os dados e o código de dentro do index.html (backlog #222, achado WEB-005 da auditoria: index.html acima de 1 MB).

Antes: o index.html trazia 2,64 MB de JSON embutido (<script id="dados-raw">) e 27 KB de código. Depois:
  dados/dados-portal.json   o mesmo JSON, byte a byte
  app.js                    o código da página (primeira linha troca JSON.parse(...) por window.__DADOS_PORTAL)
  index.html                só um carregador: busca o JSON e então injeta o app.js como script clássico
O app.js continua um script clássico no escopo global, porque os botões gerados usam onclick="voltarTemas()" e similares.
O número ?v= (hash do conteúdo) evita que uma página em cache use dados de outra versão.

Uso: python3 tools/externalizar_dados.py [--raiz .] [--check]
Idempotente: se o index.html já está externalizado, não faz nada. IMPORTANTE: o index.html deste repositório é gerado por um pipeline que não mora aqui;
o gerador precisa passar a produzir esta forma, senão a próxima publicação volta a embutir os dados."""
import argparse, hashlib, json, pathlib, re, sys

BLOCO_DADOS = re.compile(r'<script type="application/json" id="dados-raw">(.*?)</script>\s*', re.S)
LINHA_INICIAL = "const DADOS = JSON.parse(document.getElementById('dados-raw').textContent);"
CARREGADOR = '''<script>
(function(){{
  var alvo = document.getElementById('conteudo');
  function erro(){{
    if(alvo) alvo.innerHTML = '<p>Não foi possível carregar os dados do portal. Recarregue a página; se persistir, tente novamente mais tarde.</p>';
  }}
  fetch('dados/dados-portal.json?v={vd}').then(function(r){{
    if(!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }}).then(function(d){{
    window.__DADOS_PORTAL = d;
    var s = document.createElement('script');
    s.src = 'app.js?v={va}';
    s.onerror = erro;
    document.body.appendChild(s);
  }}).catch(erro);
}})();
</script>
'''


def main(argv=None):
    a = argparse.ArgumentParser(); a.add_argument("--raiz", default="."); a.add_argument("--check", action="store_true")
    o = a.parse_args(argv)
    raiz = pathlib.Path(o.raiz); idx = raiz / "index.html"
    html = idx.read_text(encoding="utf-8")
    m = BLOCO_DADOS.search(html)
    if not m:
        print("index.html já está sem dados embutidos; nada a fazer."); return 0
    dados = m.group(1)
    json.loads(dados)                                              # tem de ser JSON válido
    resto = html[m.end():]
    ms = re.match(r'<script>\s*(' + re.escape(LINHA_INICIAL) + r'.*?)</script>\s*', resto, re.S)
    if not ms:
        print("ERRO: o script principal não começa com a linha esperada; nada foi alterado.", file=sys.stderr); return 1
    codigo = ms.group(1).replace(LINHA_INICIAL, "const DADOS = window.__DADOS_PORTAL;", 1)
    vd = hashlib.sha256(dados.encode("utf-8")).hexdigest()[:8]
    va = hashlib.sha256(codigo.encode("utf-8")).hexdigest()[:8]
    novo = html[:m.start()] + CARREGADOR.format(vd=vd, va=va) + resto[ms.end():]
    if o.check:
        print("MUDARIA: index.html %d -> %d bytes; dados/dados-portal.json %d bytes; app.js %d bytes" % (len(html.encode()), len(novo.encode()), len(dados.encode()), len(codigo.encode())))
        return 0
    (raiz / "dados").mkdir(exist_ok=True)
    (raiz / "dados" / "dados-portal.json").write_text(dados, encoding="utf-8")
    (raiz / "app.js").write_text(codigo, encoding="utf-8")
    idx.write_text(novo, encoding="utf-8")
    print("index.html %d -> %d bytes; dados/dados-portal.json %d; app.js %d (v=%s/%s)" % (len(html.encode()), len(novo.encode()), len(dados.encode()), len(codigo.encode()), vd, va))
    return 0


if __name__ == "__main__":
    sys.exit(main())
