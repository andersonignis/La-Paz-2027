// Categoria nas despesas reais: menu no formulário (com emojis) e planilha com coluna de categoria
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';
  const CATEGORIAS = { 'Alimentação': '🍽️', 'Transporte': '🚕', 'Hospedagem': '🏨', 'Passeios': '🗺️', 'Compras': '🛍️', 'Outros': '📦' };
  const CHAVE_PENDENTES = 'lapaz_categorias_pendentes';
  const VALIDADE_MS = 15 * 60 * 1000; // categoria pendente expira depois de 15 min

  document.head.insertAdjacentHTML('beforeend', `<style>
#cat-despesa { padding:8px; border:1px solid #ccc; border-radius:6px; font:inherit; flex:1; min-width:150px; background:#fff; color:#2c3e50; }
@media (prefers-color-scheme: dark) {
  #cat-despesa { background:#1b2530; color:#e4e9ee; border-color:#41566b; }
}
</style>`);

  const valor = $('valor-despesa');
  const form = $('form-despesa');
  if (!valor || !form) return;

  const select = document.createElement('select');
  select.id = 'cat-despesa';
  select.setAttribute('aria-label', 'Categoria');
  select.innerHTML = '<option value="">🏷️ Categoria</option>' +
    Object.keys(CATEGORIAS).map(c => `<option value="${c}">${CATEGORIAS[c]} ${c}</option>`).join('');
  valor.insertAdjacentElement('afterend', select);

  let banco = null, db = null, auth = null;
  let chavesConhecidas = null;   // despesas já vistas

  function categoriasSalvas() { return L('categorias') || {}; }

  // ---------- Fila de categorias pendentes (lançamentos novos) ----------
  function lerPendentes() {
    try { return JSON.parse(localStorage.getItem(CHAVE_PENDENTES)) || []; } catch (e) { return []; }
  }
  function salvarPendentes(lista) {
    try { localStorage.setItem(CHAVE_PENDENTES, JSON.stringify(lista)); } catch (e) {}
  }

  // Dados que identificam um lançamento (são os mesmos que o site grava)
  function assinatura(d) {
    return [d.desc || '', d.data || '', d.hora || '', d.moeda || '', String(d.valor ?? ''), d.pagador || ''].join('|');
  }

  // Ao editar, a categoria da despesa aparece selecionada
  document.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('.btn-edit-tabela-despesas');
    if (!btn) return;
    const id = btn.dataset.id;
    setTimeout(() => { select.value = categoriasSalvas()[id] || ''; }, 150);
  }, true);

  // Roda antes do site salvar o formulário: guarda a categoria escolhida
  form.addEventListener('submit', () => {
    const cat = select.value;
    const editKey = $('edit-id-despesa').value;

    if (editKey) {
      // Edição: grava a categoria escolhida, ou remove a antiga se ficou vazia
      if (db && banco) {
        const caminho = db.ref(banco, 'categorias/' + editKey);
        const acao = cat ? db.set(caminho, cat) : db.remove(caminho);
        acao.catch(() => {});
      }
    } else if (cat) {
      // Lançamento novo: guarda a categoria junto com os dados que identificam a despesa
      const dados = {
        desc: $('desc-despesa').value,
        data: $('data-despesa').value,
        hora: $('hora-despesa').value || '12:00',
        moeda: $('moeda-despesa').value,
        valor: $('valor-despesa').value,
        pagador: $('pagador-despesa').value
      };
      const fila = lerPendentes().filter(p => Date.now() - p.t < VALIDADE_MS);
      fila.push({ assin: assinatura(dados), cat, t: Date.now() });
      salvarPendentes(fila);
    }
    select.value = '';
  }, true);

  // Quando um lançamento novo aparece no banco, associa a categoria pendente que tem os mesmos dados
  function ouvirDespesas(s) {
    const todas = s.val() || {};
    const atuais = Object.keys(todas);
    if (chavesConhecidas === null) { chavesConhecidas = new Set(atuais); return; }
    const novas = atuais.filter(k => !chavesConhecidas.has(k));
    atuais.forEach(k => chavesConhecidas.add(k));
    if (!novas.length || !db || !auth || !auth.currentUser) return;

    let fila = lerPendentes().filter(p => Date.now() - p.t < VALIDADE_MS);
    novas.forEach(k => {
      const assin = assinatura(todas[k]);
      const i = fila.findIndex(p => p.assin === assin);
      if (i === -1) return;
      const cat = fila[i].cat;
      fila.splice(i, 1);
      db.set(db.ref(banco, 'categorias/' + k), cat).catch(() => {});
    });
    salvarPendentes(fila);
  }

  // Planilha de despesas com a coluna Categoria (substitui o botão original)
  function csvDespesas() {
    const despesas = L('despesas') || {};
    const cotacoes = L('cotacoes') || {};
    const categorias = categoriasSalvas();
    const cambioRaw = L('cambio') || {};
    const cambio = { bs: parseFloat(cambioRaw.bs) || 0.85, usd: parseFloat(cambioRaw.usd) || 5.5 };
    const num = n => n.toFixed(2).replace('.', ',');
    const cab = ['Descrição', 'Data', 'Hora', 'Moeda Original', 'Valor Original', 'Valor em R$', 'Categoria', 'Quem Pagou', 'Dividido Com'];
    const linhas = Object.keys(despesas).map(id => {
      const d = despesas[id];
      const c = d.cotacaoLanc || cotacoes[id] || cambio;
      const n = parseFloat(d.valor) || 0;
      const brl = d.moeda === 'Bs' ? n * c.bs : d.moeda === 'US$' ? n * c.usd : n;
      const data = d.data ? d.data.split('-').reverse().join('/') : '';
      return [d.desc || '', data, d.hora || '', d.moeda || '', num(n), 'R$ ' + num(brl), categorias[id] || '', d.pagador || '', d.dividido || ''];
    }).sort((a, b) => (a[1] + a[2]).split('/').reverse().join('').localeCompare((b[1] + b[2]).split('/').reverse().join('')));
    const escapar = v => `"${String(v).replace(/"/g, '""')}"`;
    return [cab, ...linhas].map(l => l.map(escapar).join(';')).join('\r\n');
  }

  function baixarPlanilha() {
    const blob = new Blob(['\uFEFF' + csvDespesas()], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Despesas_Reais_LaPaz.csv';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Intercepta o botão Planilha de Despesas e usa a versão com categoria
  const botaoPlanilha = $('export-despesas-csv');
  if (botaoPlanilha) {
    botaoPlanilha.addEventListener('click', e => {
      e.preventDefault();
      e.stopImmediatePropagation();
      baixarPlanilha();
    }, true);
  }

  async function iniciar() {
    if (!navigator.onLine) return;
    try {
      const [app, bd, au] = await Promise.all(['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(BASE + f)));
      db = bd;
      banco = bd.getDatabase(app.getApp());
      auth = au.getAuth(app.getApp());
      bd.onValue(bd.ref(banco, 'despesas'), ouvirDespesas);
      bd.onValue(bd.ref(banco, 'categorias'), s => {
        try { localStorage.setItem('lapaz_categorias', JSON.stringify(s.val() || {})); } catch (e) {}
      });
    } catch (e) {
      // Sem conexão: usa as cópias salvas
    }
  }
  window.addEventListener('load', iniciar);
})();
