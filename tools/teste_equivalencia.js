// Prova que o index.html externalizado renderiza IGUAL ao original (backlog #222). Precisa de jsdom: npm i --no-save jsdom
// Uso: node tools/teste_equivalencia.js CAMINHO/index_original.html CAMINHO/index.html
const { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path");
const [origem, novo] = process.argv.slice(2).map(p => path.resolve(p));
if (!origem || !novo) { console.error("uso: node tools/teste_equivalencia.js ORIGINAL NOVO"); process.exit(2); }
let ok = 0;
const afirma = (c, m) => { if (!c) { console.error("FALHOU: " + m); process.exit(1); } ok++; };

async function abrir(arquivo) {
  const dom = new JSDOM(fs.readFileSync(arquivo, "utf8"), {
    url: "file://" + arquivo, runScripts: "dangerously", resources: "usable", pretendToBeVisual: true,
    beforeParse(w) {                                   // jsdom não tem fetch: lê arquivos locais
      w.fetch = u => { const p = path.join(path.dirname(arquivo), u.split("?")[0]);
        return Promise.resolve({ ok: fs.existsSync(p), status: fs.existsSync(p) ? 200 : 404, json: () => (fs.existsSync(p) ? Promise.resolve(JSON.parse(fs.readFileSync(p, "utf8"))) : Promise.reject(new Error("sem " + p))) }); };
    },
  });
  for (let i = 0; i < 150; i++) {                       // espera o app existir (o HTML estático já tem algum texto antes disso)
    let pronto = false;
    try { pronto = dom.window.eval("typeof estado !== 'undefined' && typeof render === 'function' && typeof DADOS !== 'undefined'"); } catch (e) {}
    if (pronto) break;
    await new Promise(r => setTimeout(r, 100));
  }
  await new Promise(r => setTimeout(r, 200));
  return dom;
}
const lido = w => ["conteudo", "tabs", "filtros"].map(id => (w.document.getElementById(id) || { innerHTML: "" }).innerHTML).join("\n#####\n");
const faz = (w, js) => w.eval(js);

(async () => {
  const [a, b] = [await abrir(origem), await abrir(novo)];
  const wa = a.window, wb = b.window;
  afirma(lido(wa).length > 1000 && lido(wb).length > 1000, "as duas páginas renderizaram conteúdo");
  afirma(lido(wa) === lido(wb), "aba inicial idêntica");
  for (const tab of ["geral", "temas", "mapa", "instituicoes", "raridades", "estados"]) {
    for (const w of [wa, wb]) faz(w, `estado.tab=${JSON.stringify(tab)}; render();`);
    afirma(lido(wa) === lido(wb) && lido(wa).length > 200, "aba " + tab + " idêntica (" + lido(wa).length + " caracteres)");
  }
  // detalhe de instituição + botão voltar, que usa onclick="voltarInst()" (função global)
  for (const w of [wa, wb]) faz(w, `estado.tab="instituicoes"; estado.instId=DADOS.instituicoes[0].id; render();`);
  afirma(lido(wa) === lido(wb), "detalhe da 1ª instituição idêntico");
  for (const [w, nome] of [[wa, "original"], [wb, "novo"]]) {
    const btn = w.document.querySelector("button.backbtn[onclick]");
    afirma(btn && /voltarInst/.test(btn.getAttribute("onclick")), nome + ": botão Voltar com onclick presente");
    btn.click();
    afirma(faz(w, "estado.instId") === null, nome + ": o onclick global funcionou (instId voltou a null)");
  }
  afirma(lido(wa) === lido(wb), "após Voltar, páginas idênticas");
  // busca digitada
  for (const w of [wa, wb]) faz(w, `estado.tab="geral"; estado.busca="enfermagem"; render();`);
  afirma(lido(wa) === lido(wb), "resultado de busca idêntico");
  // falha ao carregar os dados: mensagem em vez de página em branco
  const c = new JSDOM(fs.readFileSync(novo, "utf8"), { url: "file://" + novo, runScripts: "dangerously", resources: "usable", beforeParse(w) { w.fetch = () => Promise.resolve({ ok: false, status: 404 }); } });
  await new Promise(r => setTimeout(r, 400));
  afirma(/Não foi possível carregar os dados/.test(c.window.document.getElementById("conteudo").innerHTML), "sem o JSON: mensagem de erro em vez de página em branco");
  console.log("equivalência original x externalizado: %d verificações OK", ok); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
