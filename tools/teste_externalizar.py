"""Teste do tools/externalizar_dados.py com uma página em miniatura (sem Node). Uso: python3 tools/teste_externalizar.py"""
import json, os, pathlib, subprocess, sys, tempfile
sys.dont_write_bytecode = True
AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI)); import externalizar_dados as ex
OK = 0
def ok(c, m):
    global OK; assert c, "FALHOU: " + m; OK += 1

DADOS = json.dumps({"instituicoes": [{"id": 1, "nome": "Ação & Teste"}], "n": 2}, ensure_ascii=False)
CODIGO = "const $conteudo = document.getElementById('conteudo');\nfunction voltar(){ return 1; }\nrender();\n"
def pagina(dados=DADOS, inicio=ex.LINHA_INICIAL):
    return ('<html><body><div id="conteudo">x</div>\n<script type="application/json" id="dados-raw">' + dados + '</script>\n<script>\n' + inicio + '\n' + CODIGO +
            '</script>\n<script>/* tema */</script></body></html>')
def raiz(html):
    d = pathlib.Path(tempfile.mkdtemp()); (d / "index.html").write_text(html, encoding="utf-8"); return d

r = raiz(pagina()); antes = len((r / "index.html").read_bytes())
ok(ex.main(["--raiz", str(r), "--check"]) == 0 and (r / "app.js").exists() is False, "--check não grava nada")
ok(ex.main(["--raiz", str(r)]) == 0, "externaliza")
j = (r / "dados" / "dados-portal.json").read_text(encoding="utf-8")
ok(j == DADOS, "o JSON é copiado byte a byte (inclusive acentos)")
app = (r / "app.js").read_text(encoding="utf-8")
ok(app.startswith("const DADOS = window.__DADOS_PORTAL;") and app.endswith(CODIGO), "app.js: 1ª linha trocada e o resto idêntico ao código original")
novo = (r / "index.html").read_text(encoding="utf-8")
ok("dados-raw" not in novo and "JSON.parse" not in novo, "o index.html não traz mais os dados")
ok("fetch('dados/dados-portal.json?v=" in novo and "s.src = 'app.js?v=" in novo and "/* tema */" in novo, "carregador presente e o script seguinte (tema) preservado")
ok('<div id="conteudo">x</div>' in novo, "o resto da página não mudou")
v = novo.split("dados-portal.json?v=")[1][:8]; ok(len(v) == 8 and all(c in "0123456789abcdef" for c in v), "versão ?v= é um hash curto")
ok(ex.main(["--raiz", str(r)]) == 0 and (r / "index.html").read_text(encoding="utf-8") == novo, "idempotente: rodar de novo não muda nada")
# defeitos: nada é alterado
r2 = raiz(pagina(inicio="const DADOS = outra_coisa();")); orig = (r2 / "index.html").read_text(encoding="utf-8")
ok(ex.main(["--raiz", str(r2)]) == 1 and (r2 / "index.html").read_text(encoding="utf-8") == orig and not (r2 / "app.js").exists(), "script principal diferente do esperado: erro e nada alterado")
r3 = raiz(pagina(dados="{quebrado"))
try: ex.main(["--raiz", str(r3)]); levantou = False
except ValueError: levantou = True
ok(levantou and not (r3 / "app.js").exists(), "JSON inválido: erro e nada gravado")
# o repositório real já está externalizado e coerente
real = AQUI.parent
if (real / "app.js").exists():
    idx = (real / "index.html").read_text(encoding="utf-8")
    ok(len(idx.encode()) < 100_000 and "dados-raw" not in idx, "index.html real abaixo de 100 KB e sem dados embutidos")
    dados = json.loads((real / "dados" / "dados-portal.json").read_text(encoding="utf-8")); ok(len(dados["instituicoes"]) > 10, "dados reais legíveis")
    ok((real / "app.js").read_text(encoding="utf-8").startswith("const DADOS = window.__DADOS_PORTAL;"), "app.js real usa window.__DADOS_PORTAL")
print("externalizar_dados: %d verificações OK" % OK)
