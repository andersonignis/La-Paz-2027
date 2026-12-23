// Categorias no orçamento: menu no formulário, subtotal por categoria no card de progresso,
// e funções que filtram o campo "Item do orçamento" pela categoria do lançamento.
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';
  const fmtR = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const CATEGORIAS = { 'Alimentação': '🍽️', 'Transporte': '🚕', 'Hospedagem': '🏨', 'Passeios': '🗺️', 'Compras': '🛍️', 'Outros': '📦' };
  const SEM = 'Sem categoria';
  const CHAVE_PEND = 'lapaz_categorias_orc_pendentes';
  const VALIDADE_MS = 15 * 60 * 1000;

  document.head.insertAdjacentHTML('beforeend', `<style>
#cat-orcamento { padding:8px; border:1px solid #ccc; border-radius:6px; font:inherit; flex:1; min-width:150px; background:#fff; color:#2c3e50; }
#subtotal-cat { margin: 4px 0 12px; }
#subtotal-cat .linha { display:flex; justify-content:space-between; gap:8px; font-size:0.88rem; padding:6px 10px; border-radius:8px; background:#f1f5f9; color:#2c3e50; margin-bottom:6px; font-variant-numeric: tabular-nums; }
#subtotal-cat .linha b { white-space:nowrap; }
@media (prefers-color-scheme: dark) {
  #cat-orcamento { background:#1b2530; color:#e4e9ee; border-color:#41566b; }
  #subtotal-cat .linha { background:#33445a; color:#e4e9ee; }
}
</style>`);

  const valorOrc = $('valor-orcamento');
  const formOrc = $('form-orcamento');
  if (!valorOrc || !formOrc) return;

  // Menu de categoria no formulário de orçamento
  const select = document.createElement('select');
  select.id = 'cat-orcamento';
  select.setAttribute('aria-label', 'Categoria do item');
  select.innerHTML = '<option value="">🏷️ Categoria</option>' +
    Object.keys(CATEGORIAS).map(c => `<option value="${c}">${CATEGORIAS[c]} ${c}</option>`).join('');
  valorOrc.insertAdjacentElement('afterend', select);

  let banco = null, db = null, auth = null;
  let chavesOrc = null;

  function categoriasOrc() { return L('categoriasOrcamento') || {}; }

  // ---------- Cálculos (mesma lógica do alerta de orçamento) ----------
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
  function numParticipantes() { return Math.max(1, Object.keys(L('participantes') || {}).length); }
  function previstoDe(item) {
    const base = paraBRL(item.valor, item.moeda);
    return item.tipo === 'Individual' ? base * numParticipantes() : base;
  }

  // Funções que o alerta-orcamento.js usa para filtrar o campo "Item do orçamento"
  window.categoriaDoOrcamento = k => categoriasOrc()[k] || SEM;
  window.categoriaAtualDespesa = () => ($('cat-despesa') || {}).value || '';
  window.CATEGORIA_SEM = SEM;

  // ---------- Fila de categorias pendentes (lançamentos novos no orçamento) ----------
  function lerPendentes() {
    try { return JSON.parse(localStorage.getItem(CHAVE_PEND)) || []; } catch (e) { return []; }
  }
  function salvarPendentes(lista) {
    try { localStorage.setItem(CHAVE_PEND, JSON.stringify(lista)); } catch (e) {}
  }
  function assinatura(d) {
    return [d.desc || '', d.data || '', d.hora || '', d.moeda || '', String(d.valor ?? ''), d.tipo || ''].join('|');
  }
  function temDivisao() {
    const c = $('divisao-orcamento-container');
    return !!c && c.querySelectorAll('input[type="checkbox"]:checked').length > 0;
  }

  // Ao editar um item, a categoria dele aparece selecionada
  document.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('.btn-edit-tabela-orcamento');
    if (!btn) return;
    const id = btn.dataset.id;
    setTimeout(() => { select.value = categoriasOrc()[id] || ''; }, 150);
  }, true);

  // Roda antes do site salvar o formulário
  formOrc.addEventListener('submit', () => {
    const cat = select.value;
    const editKey = $('edit-id-orcamento').value;

    if (editKey) {
      // Edição: grava a categoria escolhida, ou remove a antiga se ficou vazia
      if (db && banco) {
        const caminho = db.ref(banco, 'categoriasOrcamento/' + editKey);
        const acao = cat ? db.set(caminho, cat) : db.remove(caminho);
        acao.catch(() => {});
      }
    } else if (cat && temDivisao()) {
      // Item novo: guarda a categoria junto com os dados que identificam o item
      const dados = {
        desc: $('desc-orcamento').value,
        data: $('data-orcamento').value,
        hora: $('hora-orcamento').value || '00:00',
        moeda: $('moeda-orcamento').value,
        valor: $('valor-orcamento').value,
        tipo: $('tipo-custo-orcamento').value
      };
      const fila = lerPendentes().filter(p => Date.now() - p.t < VALIDADE_MS);
      fila.push({ assin: assinatura(dados), cat, t: Date.now() });
      salvarPendentes(fila);
    }
    select.value = '';
  }, true);

  // Quando um item novo aparece no banco, associa a categoria pendente com os mesmos dados
  function ouvirOrcamento(s) {
    const todas = s.val() || {};
    const atuais = Object.keys(todas);
    if (chavesOrc === null) { chavesOrc = new Set(atuais); return; }
    const novas = atuais.filter(k => !chavesOrc.has(k));
    atuais.forEach(k => chavesOrc.add(k));
    if (!novas.length || !db || !auth || !auth.currentUser) return;

    let fila = lerPendentes().filter(p => Date.now() - p.t < VALIDADE_MS);
    novas.forEach(k => {
      const assin = assinatura(todas[k]);
      const i = fila.findIndex(p => p.assin === assin);
      if (i === -1) return;
      const cat = fila[i].cat;
      fila.splice(i, 1);
      db.set(db.ref(banco, 'categoriasOrcamento/' + k), cat).catch(() => {});
    });
    salvarPendentes(fila);
  }

  // ---------- Subtotal por categoria no card de progresso ----------
  let ultimoSub = '';
  function renderSubtotal() {
    const card = $('progresso-orc');
    if (!card) return;
    const orc = L('orcamento') || {};
    const despesas = L('despesas') || {};
    const cats = categoriasOrc();

    const grupos = {};
    Object.keys(orc).forEach(k => {
      const cat = cats[k] || SEM;
      const it = orc[k];
      if (!grupos[cat]) grupos[cat] = { previsto: 0, gasto: 0 };
      grupos[cat].previsto += previstoDe(it);
      Object.keys(despesas).forEach(id => {
        const d = despesas[id];
        if (d.itemOrcamento === k) {
          const n = parseFloat(d.valor) || 0;
          const c = d.cotacaoLanc || {};
          if (d.moeda === 'Bs') grupos[cat].gasto += n * (c.bs || cotacoes().bs);
          else if (d.moeda === 'US$') grupos[cat].gasto += n * (c.usd || cotacoes().usd);
          else grupos[cat].gasto += n;
        }
      });
    });

    const ordem = [...Object.keys(CATEGORIAS), SEM].filter(c => grupos[c]);
    let html = '';
    if (ordem.length) {
      html = ordem.map(cat => {
        const g = grupos[cat];
        const pct = g.previsto > 0 ? Math.round((g.gasto / g.previsto) * 100) : 0;
        const emoji = CATEGORIAS[cat] || '📝';
        return `<div class="linha"><span>${emoji} ${cat}: gasto <b>${fmtR.format(g.gasto)}</b> de ${fmtR.format(g.previsto)}</span><span>${pct}%</span></div>`;
      }).join('');
    }

    let bloco = $('subtotal-cat');
    if (!html) { if (bloco) bloco.remove(); ultimoSub = ''; return; }
    if (!bloco) {
      bloco = document.createElement('div');
      bloco.id = 'subtotal-cat';
      const titulo = card.querySelector('.titulo');
      if (titulo) titulo.after(bloco); else card.prepend(bloco);
    }
    if (html !== ultimoSub) {
      bloco.innerHTML = html;
      ultimoSub = html;
    }
  }

  // ---------- Dados e ciclo ----------
  function guardarCategoriasLocal(v) {
    try { localStorage.setItem('lapaz_categoriasOrcamento', JSON.stringify(v || {})); } catch (e) {}
  }

  async function iniciar() {
    if (!navigator.onLine) return;
    try {
      const [app, bd, au] = await Promise.all(['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(BASE + f)));
      db = bd;
      banco = bd.getDatabase(app.getApp());
      auth = au.getAuth(app.getApp());
      bd.onValue(bd.ref(banco, 'orcamento'), ouvirOrcamento);
      bd.onValue(bd.ref(banco, 'categoriasOrcamento'), s => guardarCategoriasLocal(s.val()));
    } catch (e) {
      // Sem conexão: usa as cópias salvas
    }
  }

  window.addEventListener('load', () => {
    setTimeout(() => {
      iniciar();
      renderSubtotal();
      setInterval(renderSubtotal, 2000);
    }, 1200);
  });
})();
