// Alerta de orçamento: vincula despesas a itens do orçamento, mostra progresso, ritmo por dia
// e avisa em 50%, 80%, 100% e, depois de estourar, o valor que já ultrapassou.
// Com categoria-orcamento.js, o campo "Item do orçamento" mostra só os itens da categoria escolhida.
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const fmtR = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const CHAVE_NOTIF = 'lapaz_alertas_orc';
  const CHAVE_TOT = 'lapaz_totais_orc';

  document.head.insertAdjacentHTML('beforeend', `<style>
#progresso-orc { margin-top: 18px; }
#progresso-orc .titulo { font-weight: 800; color: #2c3e50; margin-bottom: 8px; }
#progresso-orc .item { background: #f8f9fa; border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; border-left: 5px solid #27ae60; box-shadow: 0 2px 6px rgba(0,0,0,.06); }
#progresso-orc .item.alerta { border-left-color: #e67e22; }
#progresso-orc .item.estourado { border-left-color: #c0392b; }
#progresso-orc .nome { font-weight: 700; color: #2c3e50; }
#progresso-orc .valores { font-size: 0.85rem; color: #555; margin-top: 2px; font-variant-numeric: tabular-nums; }
#progresso-orc .barra { height: 10px; background: #e5e8eb; border-radius: 6px; overflow: hidden; margin: 6px 0; }
#progresso-orc .preench { height: 100%; border-radius: 6px; transition: width .5s ease; }
#progresso-orc .ritmo { font-size: 0.8rem; color: #7f8c8d; }
#progresso-orc details { margin-top: 6px; font-size: 0.85rem; }
#progresso-orc summary { cursor: pointer; color: #2980b9; font-weight: 600; }
#progresso-orc .lanc { border-bottom: 1px dashed #dde3e8; padding: 4px 0; color: #2c3e50; }
#progresso-orc .lanc small { color: #7f8c8d; }
.vinculo-wrap { width: 100%; margin-top: 5px; }
.vinculo-wrap label { font-size: 0.9rem; color: #555; font-weight: bold; display: block; margin-bottom: 4px; }
.vinculo-wrap select { width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 6px; font: inherit; box-sizing: border-box; }
@media (prefers-color-scheme: dark) {
  #progresso-orc .titulo, #progresso-orc .nome, #progresso-orc .lanc { color: #e4e9ee; }
  #progresso-orc .item { background: #2a3744; }
  #progresso-orc .barra { background: #41566b; }
  #progresso-orc .valores { color: #c8d1da; }
  .vinculo-wrap label { color: #c8d1da; }
  .vinculo-wrap select { background: #1b2530; color: #e4e9ee; border-color: #41566b; }
}
</style>`);

  // ---------- Cálculos ----------
  function cotacoes() {
    const c = L('cambio') || {};
    return { bs: parseFloat(c.bs) || 0.85, usd: parseFloat(c.usd) || 5.5 };
  }
  function paraBRL(valor, moeda) {
    const c = cotacoes();
    const n = parseFloat(valor) || 0;
    if (moeda === 'Bs') return n * c.bs;
    if (moeda === 'US$') return n * c.usd;
    return n;
  }
  function numParticipantes() {
    return Math.max(1, Object.keys(L('participantes') || {}).length);
  }
  // Usa a cotação do momento do lançamento; sem ela, usa a cotação atual
  function brlDesp(d) {
    const n = parseFloat(d.valor) || 0;
    const c = d.cotacaoLanc || {};
    if (d.moeda === 'Bs') return n * (c.bs || cotacoes().bs);
    if (d.moeda === 'US$') return n * (c.usd || cotacoes().usd);
    return n;
  }
  function previstoDe(item) {
    const base = paraBRL(item.valor, item.moeda);
    return item.tipo === 'Individual' ? base * numParticipantes() : base;
  }
  function diasDaViagem() {
    const datas = Object.values(L('roteiro') || {}).map(a => a.data).filter(Boolean).sort();
    if (!datas.length) return 1;
    const ini = new Date(datas[0] + 'T00:00:00');
    const fim = new Date(datas[datas.length - 1] + 'T00:00:00');
    return Math.max(1, Math.round((fim - ini) / 86400000) + 1);
  }
  function lancamentosDo(key) {
    const desp = L('despesas') || {};
    return Object.keys(desp).map(id => ({ id, ...desp[id] })).filter(d => d.itemOrcamento === key);
  }

  // ---------- Campo de vínculo no formulário de despesas ----------
  let ultimoToque = 0;          // quando o campo de vínculo foi tocado pela última vez
  let ultimoSelectHtml = '';    // lista de opções já desenhada

  function garantirSelect() {
    const btn = $('btn-salvar-despesa');
    if (!btn || $('vinculo-despesa')) return;
    const wrap = document.createElement('div');
    wrap.className = 'vinculo-wrap';
    wrap.innerHTML = '<label for="vinculo-despesa">Item do orçamento (opcional)</label><select id="vinculo-despesa"></select>';
    btn.before(wrap);
    const campo = $('vinculo-despesa');
    if (campo) ['touchstart', 'mousedown', 'focus'].forEach(ev =>
      campo.addEventListener(ev, () => { ultimoToque = Date.now(); }, { passive: true }));
  }

  // Mostra só os itens da categoria da despesa (itens sem categoria aparecem sempre)
  function itemVisivelParaDespesa(k) {
    const catDesp = typeof window.categoriaAtualDespesa === 'function' ? window.categoriaAtualDespesa() : '';
    if (!catDesp || typeof window.categoriaDoOrcamento !== 'function') return true;
    const catItem = window.categoriaDoOrcamento(k);
    return catItem === catDesp || catItem === (window.CATEGORIA_SEM || 'Sem categoria');
  }

  function preencherSelect() {
    const sel = $('vinculo-despesa');
    if (!sel) return;
    const orc = L('orcamento') || {};
    const atual = sel.value;
    const chaves = Object.keys(orc).filter(itemVisivelParaDespesa);
    const opcoes = ['<option value="">Sem vínculo</option>'].concat(
      chaves.map(k => {
        const it = orc[k];
        const prev = previstoDe(it);
        return `<option value="${k}">${it.desc} (previsto R$ ${prev.toFixed(2)})</option>`;
      })
    ).join('');
    const usuarioEscolhendo = Date.now() - ultimoToque < 8000 || document.activeElement === sel;
    if (opcoes !== ultimoSelectHtml && !usuarioEscolhendo) {
      sel.innerHTML = opcoes;
      ultimoSelectHtml = opcoes;
      sel.value = chaves.includes(atual) ? atual : '';
    }
  }

  // Ao editar uma despesa, mostra o item já vinculado
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.btn-edit-tabela-despesas');
    if (!b) return;
    const id = b.getAttribute('data-id');
    setTimeout(() => {
      const d = (L('despesas') || {})[id];
      if (d && $('vinculo-despesa')) $('vinculo-despesa').value = d.itemOrcamento || '';
    }, 250);
  });

  // ---------- Card de progresso ----------
  function garantirCard() {
    if ($('progresso-orc')) return;
    const orc = $('orcamento');
    const totalBox = orc && orc.querySelector('.total-box-orcamento');
    if (!totalBox) return;
    const card = document.createElement('div');
    card.id = 'progresso-orc';
    totalBox.after(card);
  }

  let ultimoHtml = '';
  function renderizarCard() {
    const card = $('progresso-orc');
    if (!card) return;
    const orc = L('orcamento') || {};
    const chaves = Object.keys(orc);
    if (!chaves.length) { card.innerHTML = ''; ultimoHtml = ''; return; }

    const dias = diasDaViagem();
    let html = '<div class="titulo">📊 Progresso do orçamento</div>';
    let itensHtml = '';
    const abertoAntes = !!(card.querySelector('details.det-itens') && card.querySelector('details.det-itens').open);

    chaves.forEach(k => {
      const it = orc[k];
      const previsto = previstoDe(it);
      const lanc = lancamentosDo(k);
      const gasto = lanc.reduce((s, d) => s + brlDesp(d), 0);
      const pct = previsto > 0 ? (gasto / previsto) * 100 : 0;
      const larg = Math.min(pct, 100);
      const cor = pct >= 100 ? '#c0392b' : pct >= 80 ? '#e67e22' : pct >= 50 ? '#f1c40f' : '#27ae60';
      const classe = pct >= 100 ? 'estourado' : pct >= 80 ? 'alerta' : '';

      const diasComGasto = new Set(lanc.map(d => d.data).filter(Boolean)).size || 1;
      const ritmoReal = gasto / diasComGasto;
      const ritmoPrev = previsto / dias;

      const linhasLanc = lanc
        .sort((a, b) => (a.data || '').localeCompare(b.data || ''))
        .map(d => `<div class="lanc">${d.data ? d.data.split('-').reverse().join('/') : ''} ${d.hora || ''} · ${d.desc || ''}<br><small>${d.moeda} ${parseFloat(d.valor).toFixed(2)} · ${fmtR.format(brlDesp(d))} · pagou: ${d.pagador || ''}</small></div>`)
        .join('') || '<div class="lanc"><small>Nenhum lançamento vinculado ainda.</small></div>';

      itensHtml += `
        <div class="item ${classe}">
          <div class="nome">${it.desc}</div>
          <div class="valores">Gasto ${fmtR.format(gasto)} de ${fmtR.format(previsto)} (${Math.round(pct)}%)</div>
          <div class="barra"><div class="preench" style="width:${larg}%; background:${cor};"></div></div>
          <div class="ritmo">Ritmo real: ${fmtR.format(ritmoReal)}/dia · previsto: ${fmtR.format(ritmoPrev)}/dia</div>
          <details><summary>Ver lançamentos (${lanc.length})</summary>${linhasLanc}</details>
        </div>`;
    });

    html += `<details class="det-itens"${abertoAntes ? ' open' : ''}><summary>📋 Detalhes por item (${chaves.length})</summary>${itensHtml}</details>`;

    if (html !== ultimoHtml) {
      card.innerHTML = html;
      ultimoHtml = html;
    }
  }

  // ---------- Avisos em 50%, 80%, 100% e valor excedido ----------
  function avisar(msg) {
    if (typeof window.toast === 'function') window.toast(msg);
    else alert(msg);
  }

  function verificarAlertas() {
    const orc = L('orcamento') || {};
    const notif = JSON.parse(localStorage.getItem(CHAVE_NOTIF) || '{}');
    const ultimos = JSON.parse(localStorage.getItem(CHAVE_TOT) || 'null');
    const atuais = {};
    const primeiraVez = ultimos === null;
    const antigos = ultimos || {};
    const mensagens = [];

    Object.keys(orc).forEach(k => {
      const it = orc[k];
      const previsto = previstoDe(it);
      const gasto = lancamentosDo(k).reduce((s, d) => s + brlDesp(d), 0);
      atuais[k] = gasto;
      if (previsto <= 0) return;

      const pct = (gasto / previsto) * 100;
      const marcos = notif[k] || [];

      // Primeira execução: registra o que já existe sem disparar avisos antigos
      if (primeiraVez) {
        notif[k] = [50, 80, 100].filter(m => pct >= m);
        if (gasto > previsto) notif[k].push('excesso');
        return;
      }

      const anterior = antigos[k] || 0;
      if (gasto <= anterior + 0.01) return; // só avisa quando o gasto aumenta

      [50, 80, 100].forEach(m => {
        if (pct >= m && !marcos.includes(m)) {
          marcos.push(m);
          if (m === 50) mensagens.push(`📊 ${it.desc} chegou a 50% do previsto (${fmtR.format(gasto)} de ${fmtR.format(previsto)})`);
          if (m === 80) mensagens.push(`⚠️ ${it.desc} chegou a 80% do previsto (${fmtR.format(gasto)} de ${fmtR.format(previsto)})`);
          if (m === 100) mensagens.push(`⚠️ ${it.desc} atingiu 100% do previsto`);
        }
      });

      if (gasto > previsto) {
        const excesso = gasto - previsto;
        if (!marcos.includes('excesso')) marcos.push('excesso');
        mensagens.push(`⚠️ ${it.desc} já ultrapassou o previsto em ${fmtR.format(excesso)}`);
      }

      notif[k] = marcos;
    });

    try {
      localStorage.setItem(CHAVE_NOTIF, JSON.stringify(notif));
      localStorage.setItem(CHAVE_TOT, JSON.stringify(atuais));
    } catch (e) {}

    if (mensagens.length) avisar(mensagens.join('\n'));
  }

  // ---------- Ciclo ----------
  function ciclo() {
    garantirSelect();
    preencherSelect();
    garantirCard();
    renderizarCard();
    verificarAlertas();
  }

  window.addEventListener('load', () => {
    setTimeout(() => {
      ciclo();
      setInterval(ciclo, 2000);
    }, 800);
  });
})();
