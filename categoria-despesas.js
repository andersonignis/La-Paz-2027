// Categoria nas despesas reais: menu no formulário e planilha com coluna de categoria
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';
   const CATEGORIAS = { 'Alimentação': '🍽️', 'Transporte': '🚕', 'Hospedagem': '🏨', 'Passeios': '🗺️', 'Compras': '🛍️', 'Outros': '📦' };
  select.innerHTML = '<option value="">🏷️ Categoria</option>' +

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
  select.innerHTML = '<option value="">Categoria</option>' +
    Object.keys(CATEGORIAS).map(c => `<option value="${c}">${CATEGORIAS[c]} ${c}</option>`).join('');
  valor.insertAdjacentElement('afterend', select);

  let banco = null, db = null, auth = null;
  let chavesConhecidas = null;   // despesas já vistas
  let novaCategoria = null;      // categoria escolhida para um lançamento novo (aguarda a chave)

  function categoriasSalvas() { return L('categorias') || {}; }

  // Ao editar, a categoria da despesa aparece selecionada
  document.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('.btn-edit-tabela-despesas');
    if (!btn) return;
    const id = btn.dataset.id;
    setTimeout(() => { select.value = categoriasSalvas()[id] || ''; }, 150);
  }, true);

  // Guarda a categoria escolhida antes do formulário ser limpo pelo site
  form.addEventListener('submit', () => {
    const cat = select.value;
    const editKey = $('edit-id-despesa').value;
    if (editKey) {
      if (cat && db) db.set(db.ref(banco, 'categorias/' + editKey), cat).catch(() => {});
    } else if (cat) {
      novaCategoria = cat;
    }
    select.value = '';
  }, true);

  // Quando um lançamento novo aparece no banco, grava a categoria escolhida para ele
  function ouvirDespesas(s) {
    const atuais = Object.keys(s.val() || {});
    if (chavesConhecidas === null) { chavesConhecidas = new Set(atuais); return; }
    const novas = atuais.filter(k => !chavesConhecidas.has(k));
    atuais.forEach(k => chavesConhecidas.add(k));
    if (novas.length && novaCategoria && db && auth && auth.currentUser) {
      const upd = {};
      novas.forEach(k => { upd[k] = novaCategoria; });
      db.update(db.ref(banco, 'categorias'), upd).then(() => { novaCategoria = null; }).catch(() => {});
    }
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
      const c = cotacoes[id] || cambio;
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
