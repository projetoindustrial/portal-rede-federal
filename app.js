const DADOS = window.__DADOS_PORTAL;

const $conteudo = document.getElementById('conteudo');
const $tabs = document.getElementById('tabs');
const $busca = document.getElementById('busca');
const $filtros = document.getElementById('filtros');
const $searchbarWrap = document.getElementById('searchbar-wrap');

const TABS = [
  {id:'geral', label:'Visão geral'},
  {id:'temas', label:'Por tema'},
  {id:'mapa', label:'Mapa regional'},
  {id:'instituicoes', label:'Instituições'},
  {id:'raridades', label:'Raridades'},
  {id:'estados', label:'Comparar estados'},
];

let estado = {
  tab:'geral',
  // instituicoes
  instId:null, filtroRegiao:null, soGratuito:false, ordenarPor:'mat',
  cursosVisiveis:20, pnpVisiveis:20, pnpAberto:false,
  // temas
  eixoSel:null, cursoSel:null,
  // busca
  busca:'',
  // estados
  uf1:null, uf2:null,
};

const REGIOES = ['Norte','Nordeste','Centro-Oeste','Sudeste','Sul'];
const REGIAO_SIGLA = {'Norte':'N','Nordeste':'NE','Centro-Oeste':'CO','Sudeste':'SE','Sul':'S'};
function fmt(n){
  n = Math.round(n||0);
  // separador de milhar manual — não depender de toLocaleString('pt-BR'),
  // que alguns webviews antigos ignoram silenciosamente
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
function pl(n, singular, plural){ return (n===1 ? singular : (plural||singular+'s')); }
function instById(id){ return DADOS.instituicoes.find(i=>i.id===id); }
function cursosDe(instId){ return DADOS.cursos_atuais.filter(c=>c.iid===instId); }
function pnpDe(instId){ return DADOS.pnp_compacto.filter(c=>c.iid===instId); }
function normaliza(s){ return (s||'').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
function esc(s){
  return (s===null||s===undefined?'':String(s))
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// ---------------- ROTEAMENTO (link direto/compartilhável + botão voltar) ----------------
// Cobre instituições e temas — não os 1.400+ cursos individuais, pra manter isso leve.
function hashDoEstado(){
  if(estado.tab==='temas' && estado.cursoSel) return '#/temas/'+encodeURIComponent(estado.eixoSel)+'/'+encodeURIComponent(estado.cursoSel);
  if(estado.tab==='temas' && estado.eixoSel) return '#/temas/'+encodeURIComponent(estado.eixoSel);
  if(estado.tab==='instituicoes' && estado.instId) return '#/instituicoes/'+estado.instId;
  if(estado.tab==='geral') return '#/';
  return '#/'+estado.tab;
}
function aplicarHash(){
  const partes = (location.hash||'').replace(/^#\/?/,'').split('/').filter(Boolean).map(p=>{
    try{ return decodeURIComponent(p); }catch(e){ return p; }
  });
  const tabIds = TABS.map(t=>t.id);
  estado.instId=null; estado.eixoSel=null; estado.cursoSel=null;
  if(partes.length===0){ estado.tab='geral'; return; }
  const tab = partes[0];
  if(!tabIds.includes(tab)){ estado.tab='geral'; return; }
  estado.tab = tab;
  if(tab==='instituicoes' && partes[1]){
    const id = Number(partes[1]);
    if(instById(id)) estado.instId = id;
  }
  if(tab==='temas' && partes[1]){
    estado.eixoSel = partes[1];
    if(partes[2]) estado.cursoSel = partes[2];
  }
}
let hashInterno = false;
function atualizarHash(){
  const novo = hashDoEstado();
  if(location.hash !== novo){ hashInterno = true; location.hash = novo; }
}
function atualizarTitulo(){
  let t = 'Portal de Cursos — Rede Federal EPCT';
  if(estado.tab==='instituicoes' && estado.instId){
    const inst = instById(estado.instId);
    if(inst) t = (inst.sigla||inst.tipo)+' — '+t;
  } else if(estado.tab==='temas' && estado.cursoSel){
    t = estado.cursoSel+' — '+t;
  } else if(estado.tab==='temas' && estado.eixoSel){
    t = estado.eixoSel+' — '+t;
  } else {
    const tabInfo = TABS.find(x=>x.id===estado.tab);
    if(tabInfo && tabInfo.id!=='geral') t = tabInfo.label+' — '+t;
  }
  document.title = t;
}
window.addEventListener('hashchange', ()=>{
  if(hashInterno){ hashInterno = false; return; }
  aplicarHash();
  estado.cursosVisiveis=20; estado.pnpVisiveis=20; estado.pnpAberto=false;
  window.scrollTo(0,0);
  render();
});

// ---------------- TABS ----------------
function renderTabs(){
  $tabs.innerHTML='';
  TABS.forEach(t=>{
    const b = document.createElement('button');
    b.textContent = t.label;
    b.className = estado.tab===t.id ? 'active' : '';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', estado.tab===t.id ? 'true' : 'false');
    b.onclick = ()=>{
      estado.tab = t.id; estado.instId=null; estado.eixoSel=null; estado.cursoSel=null; estado.busca=''; $busca.value='';
      window.scrollTo(0,0); render(); atualizarHash();
    };
    $tabs.appendChild(b);
  });
}

// ---------------- ABA: VISÃO GERAL ----------------
function viewGeral(){
  const totalOfertas = DADOS.timeline.reduce((s,t)=>s+t.n_ofertas,0);
  const totalMat = DADOS.timeline.reduce((s,t)=>s+(t.mat||0),0);
  const totalCursosEad = DADOS.cursos_atuais.length;
  const maxOfertas = Math.max(...DADOS.timeline.map(t=>t.n_ofertas));

  const marcos = {2008:'Lei 11.892 cria os Institutos Federais', 2011:'Pronatec (Lei 12.513) amplia EaD via Rede e-Tec'};

  let html = `
    <div class="stats">
      <div><b>${fmt(totalOfertas)}</b>ofertas mapeadas (2004-2024)</div>
      <div><b>${fmt(totalMat)}</b>matrículas somadas</div>
      <div><b>${fmt(totalCursosEad)}</b>cursos no catálogo atual (2026)</div>
    </div>

    <h2 class="section-title">Expansão da rede</h2>
    <p class="section-sub">Ofertas iniciadas por ano — barras douradas marcam mudanças de política pública.</p>
    <div class="timeline-strip">`;
  DADOS.timeline.forEach(t=>{
    const h = Math.max(4, Math.round(78 * t.n_ofertas / maxOfertas));
    const isMarco = marcos[t.ano] ? ' marco' : '';
    html += `<div class="timeline-bar${isMarco}" style="height:${h}px" title="${t.ano}: ${fmt(t.n_ofertas)} ofertas, ${fmt(t.mat)} matrículas"></div>`;
  });
  html += `</div><div class="timeline-labels"><span>${DADOS.timeline[0].ano}</span><span>${DADOS.timeline[DADOS.timeline.length-1].ano}</span></div>`;
  html += `<div class="marco-legend">`;
  Object.entries(marcos).forEach(([ano,desc])=>{ html += `<div><b>${ano}</b> — ${desc}</div>`; });
  html += `</div>`;

  // radar presencial x ead nacional
  const modAgg = {};
  DADOS.radar.forEach(r=>{
    const modNorm = normaliza(r.mod);
    let key;
    if(modNorm === normaliza('Educação a Distância')) key = 'EaD';
    else if(modNorm === normaliza('Educação Presencial')) key = 'Presencial';
    else { console.warn('Modalidade não reconhecida, ignorada no gráfico Presencial x EaD:', r.mod); return; }
    modAgg[key] = modAgg[key] || {mat:0,conc:0,evad:0,em_curso:0};
    modAgg[key].mat += r.mat||0; modAgg[key].conc += r.conc||0; modAgg[key].evad += r.evad||0;
    modAgg[key].em_curso += r.em_curso||0;
  });
  html += `<h2 class="section-title">Conclusão x evasão — Presencial x EaD</h2>
    <p class="section-sub">Não é "EaD funciona melhor" — cursos EaD costumam ser curtos (FIC) e concluem rápido; cursos presenciais técnicos/licenciatura levam anos "em curso". A barra clara é quem ainda está cursando — nem concluiu, nem evadiu.</p>`;
  ['Presencial','EaD'].forEach(k=>{
    const m = modAgg[k]; if(!m || !m.mat) return;
    const pConc = Math.round(100*m.conc/m.mat), pEvad = Math.round(100*m.evad/m.mat);
    const pCurso = Math.max(0, 100-pConc-pEvad);
    html += `
      <div class="compare-bar-row">
        <div class="label"><span>${k}</span><span>${fmt(m.mat)} matrículas</span></div>
        <div class="compare-track">
          <div class="compare-seg a" style="width:${pConc}%" title="${pConc}% concluintes"></div>
          <div class="compare-seg c" style="width:${pCurso}%" title="${pCurso}% em curso"></div>
          <div class="compare-seg b" style="width:${pEvad}%" title="${pEvad}% evadidos"></div>
        </div>
        <div class="info" style="margin-top:3px;">${pConc}% concluintes · ${pCurso}% em curso · ${pEvad}% evadidos</div>
      </div>`;
  });

  html += `<h2 class="section-title">Onde a matrícula se concentra</h2>
    <p class="section-sub">Sul reúne 8 instituições e mais matrículas somadas que qualquer outra região — escala não segue número de institutos.</p>`;
  const regMat = {};
  DADOS.reg_eixo.forEach(r=>{ regMat[r.r] = (regMat[r.r]||0) + (r.mat||0); });
  const maxReg = Math.max(...Object.values(regMat));
  REGIOES.slice().sort((a,b)=>(regMat[b]||0)-(regMat[a]||0)).forEach(r=>{
    const v = regMat[r]||0;
    const w = Math.round(100*v/maxReg);
    html += `<div class="compare-bar-row"><div class="label"><span>${r}</span><span>${fmt(v)}</span></div>
      <div class="compare-track"><div class="compare-seg a" style="width:${w}%"></div></div></div>`;
  });

  return html;
}

// ---------------- ABA: POR TEMA ----------------
function viewTemas(){
  if(estado.cursoSel){
    return viewTemaCursoDetalhe();
  }
  if(estado.eixoSel){
    return viewTemaEixoDetalhe();
  }
  let eixos = DADOS.eixos.slice();
  if(estado.busca){
    const q = normaliza(estado.busca);
    eixos = eixos.filter(e=>normaliza(e.eixo).includes(q));
  }
  const maxMat = Math.max(...DADOS.eixos.map(e=>e.mat||0));
  let html = `<h2 class="section-title">O que você quer aprender?</h2>
    <p class="section-sub">14 grandes áreas cobrindo toda a rede — não só EaD. Toque num tema pra ver os cursos.</p>`;
  eixos.sort((a,b)=>(b.mat||0)-(a.mat||0));
  eixos.forEach(e=>{
    const w = Math.round(100*(e.mat||0)/maxMat);
    html += `
      <div class="eixo-card" data-eixo="${encodeURIComponent(e.eixo)}">
        <div class="row1"><span class="nome">${esc(e.eixo)}</span><span class="n">${e.n_cursos} ${pl(e.n_cursos,'curso')}</span></div>
        <div class="bar-wrap"><div class="bar" style="width:${w}%"></div></div>
        <div class="meta2">${fmt(e.mat)} matrículas · ${fmt(e.n_ofertas)} ${pl(e.n_ofertas,'oferta')} em todo o país</div>
      </div>`;
  });
  return html;
}

function viewTemaEixoDetalhe(){
  const eixo = estado.eixoSel;
  const cursosNoEixo = {};
  DADOS.pnp_compacto.filter(c=>c.eixo===eixo).forEach(c=>{
    if(!cursosNoEixo[c.curso]) cursosNoEixo[c.curso] = {curso:c.curso, tipo:c.tipo, subeixo:c.subeixo, mat:0, n_inst:new Set(), modalidades:new Set()};
    cursosNoEixo[c.curso].mat += c.mat||0;
    cursosNoEixo[c.curso].n_inst.add(c.iid);
    cursosNoEixo[c.curso].modalidades.add(c.mod);
  });
  let lista = Object.values(cursosNoEixo).sort((a,b)=>b.mat-a.mat);
  if(estado.busca){
    const q = normaliza(estado.busca);
    lista = lista.filter(c=>normaliza(c.curso).includes(q));
  }
  let html = `<button class="backbtn" onclick="voltarTemas()">← Todos os temas</button>
    <div class="detail-head"><h2>${esc(eixo)}</h2><div class="meta">${lista.length} ${pl(lista.length,'curso')} distintos oferecidos neste tema</div></div>`;
  lista.forEach(c=>{
    html += `
      <div class="card clickable" data-curso="${encodeURIComponent(c.curso)}">
        <div class="row1"><span style="font-weight:600;font-size:14px;">${esc(c.curso)}</span><span class="n">${fmt(c.mat)} mat.</span></div>
        <div class="nome-sec">${esc(c.tipo||'')}${c.subeixo? ' · '+esc(c.subeixo) : ''} · oferecido em ${c.n_inst.size} ${pl(c.n_inst.size,'instituição','instituições')} · ${esc(Array.from(c.modalidades).join(', '))}</div>
      </div>`;
  });
  return html;
}

function viewTemaCursoDetalhe(){
  const curso = estado.cursoSel;
  const ofertas = DADOS.pnp_compacto.filter(c=>c.curso===curso);
  let html = `<button class="backbtn" onclick="voltarTemaEixo()">← ${esc(estado.eixoSel)}</button>
    <div class="detail-head"><h2>${esc(curso)}</h2><div class="meta">Onde este curso é oferecido</div></div>`;
  const porInst = {};
  ofertas.forEach(o=>{ (porInst[o.iid]=porInst[o.iid]||[]).push(o); });
  Object.keys(porInst).forEach(iid=>{
    const inst = instById(Number(iid));
    if(!inst) return;
    const grupo = porInst[iid];
    const mat = grupo.reduce((s,g)=>s+(g.mat||0),0);
    html += `
      <div class="card">
        <div class="row1"><span class="sigla" style="font-size:14px;">${esc(inst.sigla||inst.tipo)}</span><span class="n">${fmt(mat)} mat.</span></div>
        <div class="nome-sec">${esc(inst.nome)}</div>
        <div class="info" style="margin-top:6px;">
          ${grupo.map(g=>`<div>${esc(g.mod)}${g.ch? ' · '+esc(String(g.ch))+'h':''}${g.n>1? ' · '+g.n+' campi':''}</div>`).join('')}
        </div>
      </div>`;
  });
  return html;
}
function voltarTemas(){ estado.eixoSel=null; estado.cursoSel=null; render(); atualizarHash(); }
function voltarTemaEixo(){ estado.cursoSel=null; render(); atualizarHash(); }

// ---------------- ABA: MAPA REGIONAL ----------------
function corIndice(idx){
  if(idx===null || idx===undefined) return '#526575';
  if(idx>=1.8) return '#08263D';
  if(idx>=1.2) return '#0E5263';
  if(idx>=0.8) return '#1A7A8C';
  if(idx>=0.4) return '#80D2D2';
  return '#CCEDED';
}
function textoIndice(idx){
  // fundos claros (índice baixo) precisam de texto escuro, não branco
  if(idx===null || idx===undefined) return '#fff';
  return idx>=0.8 ? '#fff' : '#172B3A';
}
function viewMapa(){
  let html = `<h2 class="section-title">Sotaque regional por tema</h2>
    <p class="section-sub">Índice de concentração: quanto mais escuro, mais aquele tema pesa <i>proporcionalmente</i> na região, comparado à média nacional. 1,0 = igual à média nacional.</p>`;
  const eixos = DADOS.eixos.map(e=>e.eixo);
  eixos.forEach(eixo=>{
    html += `<div class="heat-row"><div class="eixo-nome">${esc(eixo)}</div><div class="heat-cells">`;
    REGIOES.forEach(r=>{
      const cell = DADOS.reg_eixo.find(x=>x.r===r && x.eixo===eixo);
      const idx = cell ? cell.indice : null;
      html += `<div class="heat-cell" style="background:${corIndice(idx)};color:${textoIndice(idx)}" title="${r}: índice ${idx!==null?idx:'—'}">
        <span class="r">${REGIAO_SIGLA[r]}</span><span class="v">${idx!==null?idx.toFixed(1):'—'}</span></div>`;
    });
    html += `</div></div>`;
  });
  return html;
}

// ---------------- ABA: INSTITUIÇÕES ----------------
const ORDENACOES = [
  {id:'mat', label:'Matrículas somadas', get:i=>i.mat},
  {id:'conc', label:'Taxa de conclusão', get:i=>i.taxa_conclusao||0},
  {id:'eixos', label:'Diversidade de temas', get:i=>i.n_eixos},
  {id:'recente', label:'Crescimento recente', get:i=>i.mat_recente},
];
function viewInstituicoes(){
  if(estado.instId){ return viewInstDetalhe(); }
  let lista = DADOS.instituicoes.slice();
  if(estado.filtroRegiao) lista = lista.filter(i=>i.regiao===estado.filtroRegiao);
  if(estado.busca){
    const q = normaliza(estado.busca);
    const instComCurso = new Set(DADOS.cursos_atuais.filter(c=>normaliza(c.c).includes(q)).map(c=>c.iid));
    lista = lista.filter(i => normaliza(i.nome).includes(q) || normaliza(i.sigla).includes(q) || instComCurso.has(i.id));
  }
  if(estado.soGratuito){
    const instGrat = new Set(DADOS.cursos_atuais.filter(c=>c.g==='Sim').map(c=>c.iid));
    lista = lista.filter(i => instGrat.has(i.id));
  }
  if(lista.length===0) return `<div class="ds-empty"><h3 class="ds-empty__title">Nenhuma instituição encontrada</h3><p class="ds-empty__text">Nenhuma instituição bate com os filtros atuais. Remova um filtro ou busque por outro termo.</p><button type="button" class="ds-empty__action" onclick="limparFiltrosInst()">Limpar filtros</button></div>`;

  const ord = ORDENACOES.find(o=>o.id===estado.ordenarPor);
  let html = `<h2 class="section-title" style="margin-top:14px;">Instituições</h2>
    <div class="sort-row">`;
  ORDENACOES.forEach(o=>{
    html += `<span class="chip ${estado.ordenarPor===o.id?'active':''}" data-ord="${o.id}">${o.label}</span>`;
  });
  html += `</div>`;

  lista.sort((a,b)=> ord.get(b) - ord.get(a));
  lista.forEach(i=>{
    const val = ord.get(i);
    const valLabel = estado.ordenarPor==='conc' ? (val?val+'%':'—') : fmt(val);
    html += `
      <div class="card clickable" data-id="${i.id}">
        <div class="row1">
          <div><div class="sigla">${esc(i.sigla || i.tipo)}</div><div class="nome-sec">${esc(i.nome)} · ${esc(i.regiao)}</div></div>
          <div class="n">${valLabel}</div>
        </div>
        ${!i.web ? `<span class="selo">dado 2023 (PNP), sem verificação atual</span>` : ''}
      </div>`;
  });
  return html;
}

function seloConfianca(r){
  if(r==='CONVERGE') return '<span class="badge confianca alta">✓ Confirmado no censo oficial 2023</span>';
  if(r==='DIVERGE_RESOLVIDO_PLANILHA_ATUAL') return '<span class="badge confianca media">Revisado manualmente</span>';
  return '';
}
function cursoCard(c){
  const carga = c.ch ? `${esc(c.ch)}${c.chu? ' '+esc(c.chu) : 'h'}` : null;
  return `<div class="curso-card"><div class="nome">${esc(c.c)}</div>
    <div class="badges">${c.m?`<span class="badge">${esc(c.m)}</span>`:''}${c.t?`<span class="badge">${esc(c.t)}</span>`:''}${c.g==='Sim'?`<span class="badge gratuito">Gratuito</span>`:''}${seloConfianca(c.r)}</div>
    <div class="info">${c.s?`<div>${esc(c.s)}</div>`:''}${carga?`<div>Carga horária: ${carga}</div>`:''}${c.p?`<div>Polo/local: ${esc(c.p)}</div>`:''}${c.u?`<div><a href="${esc(c.u)}" target="_blank" rel="noopener">Ver na fonte oficial →</a></div>`:''}</div></div>`;
}
function pnpRow(p){
  const carga = p.ch ? `${esc(p.ch)}h` : '—';
  const campi = p.n>1 ? ` · ${p.n} campi` : '';
  const turno = p.turnos ? ` · ${esc(p.turnos)}` : '';
  return `<div class="row-line"><span class="c">${esc(p.curso)}${p.mod? ' — '+esc(p.mod) : ''}</span><span class="d">${carga}${campi}${turno}</span></div>`;
}
function viewInstDetalhe(){
  const inst = instById(estado.instId);
  if(!inst) return `<div class="ds-empty"><h3 class="ds-empty__title">Instituição não encontrada</h3><p class="ds-empty__text">Esse endereço não corresponde a nenhuma instituição do catálogo.</p><button type="button" class="ds-empty__action" onclick="voltarListaInst()">Voltar à lista</button></div>`;
  const cursos = cursosDe(inst.id);
  const pnp = pnpDe(inst.id);
  const PAGINA = 20;

  let html = `<button class="backbtn" onclick="voltarInst()">← Voltar</button>
    <div class="detail-head"><h2>${esc(inst.nome)}</h2>
      <div class="meta">${inst.sigla?esc(inst.sigla)+' · ':''}${esc(inst.tipo)} · ${esc(inst.regiao)}${inst.uf?' ('+esc(inst.uf)+')':''}</div>
      <div class="meta">${fmt(inst.mat)} matrículas históricas · ${inst.taxa_conclusao?inst.taxa_conclusao+'% conclusão':''} · ${inst.n_eixos} ${pl(inst.n_eixos,'tema diferente','temas diferentes')}</div>
      ${!inst.web ? `<span class="selo">dado 2023 (PNP), sem verificação atual</span>` : ''}
      ${inst.pres_total ? `<div class="pres-agregado"><strong>${fmt(inst.pres_total)}</strong> ofertas presenciais também identificadas${inst.pres_distintos?` (${fmt(inst.pres_distintos)} distintas)`:''}${inst.pres_breakdown?` — ${esc(inst.pres_breakdown)}`:''}<div class="nome-sec" style="margin-top:2px;">Contagem agregada de verificação institucional — não é lista de cursos individuais, ver <code>ACHADOS_dados_nao_aproveitados.md</code></div></div>` : ''}
    </div>`;

  if(cursos.length){
    const visiveis = cursos.slice(0, estado.cursosVisiveis);
    html += visiveis.map(cursoCard).join('');
    if(cursos.length > estado.cursosVisiveis){
      const restantes = cursos.length - estado.cursosVisiveis;
      html += `<button class="loadmore" id="carregar-cursos">Carregar mais ${Math.min(PAGINA,restantes)} de ${restantes} restantes</button>`;
    }
  } else if(!pnp.length){
    html += `<div class="ds-empty"><h3 class="ds-empty__title">Nenhum curso catalogado</h3><p class="ds-empty__text">Esta instituição ainda não tem cursos catalogados.</p></div>`;
  }

  if(pnp.length){
    const pnpVisiveis = pnp.slice(0, estado.pnpVisiveis);
    html += `
      <details class="toggle" ${estado.pnpAberto ? 'open' : ''}>
        <summary>Ver dados do censo PNP 2023 (${pnp.length} ${pl(pnp.length,'registro')})</summary>
        <div class="rows-inner" id="pnp-rows">${pnpVisiveis.map(pnpRow).join('')}</div>
        ${pnp.length > estado.pnpVisiveis ? `<div class="rows-inner"><button class="loadmore" id="carregar-pnp">Carregar mais ${Math.min(PAGINA, pnp.length-estado.pnpVisiveis)} de ${pnp.length-estado.pnpVisiveis} restantes</button></div>` : ''}
      </details>`;
  }
  return html;
}
function voltarInst(){ estado.instId=null; render(); atualizarHash(); }

// ---------------- ABA: RARIDADES ----------------
function viewRaridades(){
  let lista = DADOS.raros.slice();
  if(estado.busca){
    const q = normaliza(estado.busca);
    lista = lista.filter(c=>normaliza(c.curso).includes(q) || normaliza(c.eixo).includes(q));
  }
  let html = `<h2 class="section-title">Só existe aqui</h2>
    <p class="section-sub">${DADOS.raros.length} cursos com uma única oferta registrada em todo o Brasil (PNP 2023) — o canto mais raro do catálogo.</p>`;
  lista.forEach(c=>{
    const inst = instById(c.iid);
    html += `
      <div class="card">
        <div class="row1"><span style="font-weight:600;font-size:14px;">${esc(c.curso)}</span><span class="selo raro">único no país</span></div>
        <div class="nome-sec">${esc(c.tipo||'')}${c.eixo? ' · '+esc(c.eixo) : ''}</div>
        <div class="info" style="margin-top:6px;">
          <div>${inst? esc(inst.sigla||inst.tipo) : ''} — ${esc(c.campus||'')}${c.uf? ' ('+esc(c.uf)+')':''}</div>
          <div>${esc(c.mod||'')}${c.ch? ' · '+esc(c.ch)+'h':''}${c.mat? ' · '+fmt(c.mat)+' matrículas históricas':''}</div>
        </div>
      </div>`;
  });
  return html;
}

// ---------------- ABA: COMPARAR ESTADOS ----------------
function viewEstados(){
  const estados = DADOS.estados.slice().sort((a,b)=>a.uf.localeCompare(b.uf));
  if(!estado.uf1) estado.uf1 = estados[0].uf;
  if(!estado.uf2) estado.uf2 = estados[1].uf;
  const e1 = estados.find(e=>e.uf===estado.uf1);
  const e2 = estados.find(e=>e.uf===estado.uf2);

  let html = `<h2 class="section-title">Comparar dois estados</h2>
    <p class="section-sub">Pensado pra quem está decidindo entre duas cidades ou estados pra estudar.</p>
    <div class="estado-cols">
      <div><select id="sel-uf1">${estados.map(e=>`<option value="${esc(e.uf)}" ${e.uf===estado.uf1?'selected':''}>${esc(e.uf)}</option>`).join('')}</select></div>
      <div><select id="sel-uf2">${estados.map(e=>`<option value="${esc(e.uf)}" ${e.uf===estado.uf2?'selected':''}>${esc(e.uf)}</option>`).join('')}</select></div>
    </div>`;

  if(e1 && e2){
    const evasao1 = e1.mat? Math.round(1000*e1.evad/e1.mat)/10 : 0;
    const evasao2 = e2.mat? Math.round(1000*e2.evad/e2.mat)/10 : 0;
    const conc1 = e1.mat? Math.round(1000*e1.conc/e1.mat)/10 : 0;
    const conc2 = e2.mat? Math.round(1000*e2.conc/e2.mat)/10 : 0;
    const linhas = [
      ['Região', esc(e1.regiao), esc(e2.regiao)],
      ['Instituições', fmt(e1.n_inst), fmt(e2.n_inst)],
      ['Campi', fmt(e1.n_campi), fmt(e2.n_campi)],
      ['Ofertas (PNP 2023)', fmt(e1.n_ofertas), fmt(e2.n_ofertas)],
      ['Cursos distintos', fmt(e1.n_cursos), fmt(e2.n_cursos)],
      ['Temas diferentes', fmt(e1.n_eixos), fmt(e2.n_eixos)],
      ['Matrículas', fmt(e1.mat), fmt(e2.mat)],
      ['Taxa de conclusão (conclusões ÷ matrículas)', conc1+'%', conc2+'%'],
      ['Taxa de evasão', evasao1+'%', evasao2+'%'],
      ['Tema mais forte', esc(e1.top_eixo||'—'), esc(e2.top_eixo||'—')],
    ];
    html += `<table class="compare-table"><tbody>`;
    linhas.forEach(([k,v1,v2])=>{
      html += `<tr><td class="k">${k}</td><td class="v1">${v1}</td><td class="v2">${v2}</td></tr>`;
    });
    html += `</tbody></table>`;
  }
  return html;
}

// ---------------- FILTROS (por aba) ----------------
function renderFiltros(){
  $filtros.innerHTML = '';
  if(estado.tab==='instituicoes'){
    REGIOES.forEach(r=>{
      const chip = document.createElement('span');
      chip.className = 'chip' + (estado.filtroRegiao===r ? ' active' : '');
      chip.textContent = r;
      chip.onclick = ()=>{ estado.filtroRegiao = (estado.filtroRegiao===r? null : r); render(); };
      $filtros.appendChild(chip);
    });
    const chipG = document.createElement('span');
    chipG.className = 'chip' + (estado.soGratuito ? ' active' : '');
    chipG.textContent = 'Confirmado gratuito';
    chipG.onclick = ()=>{ estado.soGratuito = !estado.soGratuito; render(); };
    $filtros.appendChild(chipG);
  }
}

const BUSCA_VISIVEL = {geral:false, temas:true, mapa:false, instituicoes:true, raridades:true, estados:false};

// ---------------- RENDER PRINCIPAL ----------------
function limparFiltrosInst(){estado.filtroRegiao=null;estado.soGratuito=false;estado.busca='';$busca.value='';render();}
function voltarListaInst(){estado.instId=null;window.scrollTo(0,0);render();atualizarHash();}
function render(){
  renderTabs();
  atualizarTitulo();
  renderFiltros();
  $searchbarWrap.style.display = BUSCA_VISIVEL[estado.tab] ? '' : 'none';

  let html = '';
  if(estado.tab==='geral') html = viewGeral();
  else if(estado.tab==='temas') html = viewTemas();
  else if(estado.tab==='mapa') html = viewMapa();
  else if(estado.tab==='instituicoes') html = viewInstituicoes();
  else if(estado.tab==='raridades') html = viewRaridades();
  else if(estado.tab==='estados') html = viewEstados();
  $conteudo.innerHTML = html;

  // listeners pós-render
  if(estado.tab==='instituicoes'){
    document.querySelectorAll('#conteudo .card[data-id]').forEach(el=>{
      el.onclick = ()=>{ estado.instId = Number(el.dataset.id); estado.cursosVisiveis=20; estado.pnpVisiveis=20; estado.pnpAberto=false; window.scrollTo(0,0); render(); atualizarHash(); };
    });
    document.querySelectorAll('.sort-row .chip').forEach(el=>{
      el.onclick = ()=>{ estado.ordenarPor = el.dataset.ord; render(); };
    });
    const btnCursos = document.getElementById('carregar-cursos');
    if(btnCursos) btnCursos.onclick = ()=>{ estado.cursosVisiveis += 20; render(); };
    const btnPnp = document.getElementById('carregar-pnp');
    if(btnPnp) btnPnp.onclick = ()=>{ estado.pnpVisiveis += 20; estado.pnpAberto = true; render(); };
    const detalhesPnp = document.querySelector('details.toggle');
    if(detalhesPnp) detalhesPnp.addEventListener('toggle', e=>{ estado.pnpAberto = e.target.open; });
  }
  if(estado.tab==='temas'){
    document.querySelectorAll('.eixo-card').forEach(el=>{
      el.onclick = ()=>{ estado.eixoSel = decodeURIComponent(el.dataset.eixo); estado.busca=''; $busca.value=''; window.scrollTo(0,0); render(); atualizarHash(); };
    });
    document.querySelectorAll('#conteudo .card[data-curso]').forEach(el=>{
      el.onclick = ()=>{ estado.cursoSel = decodeURIComponent(el.dataset.curso); estado.busca=''; $busca.value=''; window.scrollTo(0,0); render(); atualizarHash(); };
    });
  }
  if(estado.tab==='estados'){
    const s1=document.getElementById('sel-uf1'), s2=document.getElementById('sel-uf2');
    if(s1) s1.onchange = e=>{ estado.uf1=e.target.value; render(); };
    if(s2) s2.onchange = e=>{ estado.uf2=e.target.value; render(); };
  }
}

let buscaTimeout;
$busca.addEventListener('input', e=>{
  clearTimeout(buscaTimeout);
  const v = e.target.value;
  buscaTimeout = setTimeout(()=>{
    estado.busca = v;
    if(estado.tab==='instituicoes' && v) estado.instId=null;
    if(estado.tab==='temas' && v){ estado.eixoSel=null; estado.cursoSel=null; }
    render();
  }, 150);
});

aplicarHash();
render();
