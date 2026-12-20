// Seção Câmbio: cotação atual, registros individuais de troca/gasto/cartão e saldo por pessoa
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';
  const fmtR = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmtN = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  document.head.insertAdjacentHTML('beforeend', `<style>
#cambio { --cor: #00897b; }
#cambio .card-cambio { background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:14px; margin-top:12px; box-shadow:0 2px 8px rgba(20,40,60,.08); }
#cambio .campos { display:flex; flex-wrap:wrap; gap:8px; }
#cambio select, #cambio input { padding:8px; border:1px solid #ccc; border-radius:6px; font:inherit; flex:1; min-width:130px; background:#fff; color:#2c3e50; }
#cambio button.add { padding:9px 14px; border:none; border-radius:8px; background:#00897b; color:#fff; font-weight:bold; }
#cambio .pessoas { display:grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap:10px; margin-top:6px; }
#cambio .pessoa { border-left:5px solid var(--c, #95a5a6); background:#f8f9fa; border-radius:10px; padding:10px 12px; }
#cambio .pessoa .nome { font-weight:800; color:#2c3e50; }
#cambio .pessoa .saldo { font-size:1.05rem; font-weight:800; margin-top:4px; font-variant-numeric: tabular-nums; }
#cambio .pessoa .info { font-size:0.82rem; color:#7f8c8d; margin-top:4px; line-height:1.4; }
#cambio .neg { color:#c0392b !important; }
#cambio .lista { margin-top:10px; }
#cambio .reg { display:flex; justify-content:space-between; gap:8px; align-items:center; padding:8px 0; border-bottom:1px dashed #e2e8f0; font-size:0.9rem; color:#2c3e50; }
#cambio .reg .det { color:#7f8c8d; font-size:0.8rem; }
#cambio .reg button { background:#c0392b; color:#fff; border:none; border-radius:6px; padding:4px 8px; font-size:0.8rem; }
#cambio .vazio { color:#7f8c8d; font-style:italic; }
@media (prefers-color-scheme: dark) {
  #cambio .card-cambio { background:#2a3744; border-color:#36485a; }
  #cambio select, #cambio input { background:#1b2530; color:#e4e9ee; border-color:#41566b; }
  #cambio .pessoa { background:#33445a; }
  #cambio .pessoa .nome, #cambio .reg { color:#e4e9ee; }
  #cambio .reg { border-color:#41566b; }
}
</style>`);

  // 1) Reúne a cotação já existente, o menu e o título dentro da seção Câmbio
  const painel = $('area-financeira');
  const orcamento = $('orcamento');
  if (!painel || !orcamento) return;

  const secao = document.createElement('section');
  secao.id = 'cambio';
  const titulo = document.createElement('h2');
  titulo.textContent = '💱 Câmbio';
  secao.append(titulo);
  painel.replaceWith(secao);
  secao.append(painel);
  orcamento.before(secao);

  const linkNav = document.createElement('a');
  linkNav.href = '#cambio';
  linkNav.textContent = 'Câmbio';
  const navPart = document.querySelector('nav a[href="#participantes"]');
  if (navPart) navPart.after(linkNav);

  const linkMenu = document.createElement('a');
  linkMenu.href = '#cambio';
  linkMenu.textContent = '💱 Câmbio';
  const menuPart = document.querySelector('#fab-menu a[href="#participantes"]');
  if (menuPart) menuPart.after(linkMenu);

  // 2) Formulário do registro individual
  const card = document.createElement('div');
  card.className = 'card-cambio';
  card.innerHTML = `
    <div class="campos">
      <select id="cb-pessoa" aria-label="Pessoa"></select>
      <select id="cb-tipo" aria-label="Tipo">
        <option value="troca">🔁 Troca (R$ → moeda)</option>
        <option value="gasto">💵 Gasto em dinheiro</option>
        <option value="cartao">💳 Compra no cartão (R$)</option>
      </select>
      <select id="cb-moeda" aria-label="Moeda">
        <option value="Bs">Bs</option>
        <option value="US$">US$</option>
      </select>
      <input type="date" id="cb-data" aria-label="Data">
      <input type="number" id="cb-qtd" step="0.01" min="0" placeholder="Quantidade na moeda">
      <input type="number" id="cb-reais" step="0.01" min="0" placeholder="Valor em R$ pago">
      <input type="text" id="cb-obs" placeholder="Observação (ex: taxa, presente)">
      <button type="button" class="add" id="cb-add">Registrar</button>
    </div>
    <div class="vazio" id="cb-aviso" style="font-size:0.82rem;margin-top:8px;"></div>`;
  secao.append(card);

  const pessoasBox = document.createElement('div');
  pessoasBox.className = 'pessoas';
  secao.append(pessoasBox);

  const listaBox = document.createElement('div');
  listaBox.className = 'lista';
  secao.append(listaBox);

  $('cb-data').value = new Date().toLocaleDateString('sv-SE');

  const cores = { Anderson: '#27ae60', Vera: '#e67e22', Felipe: '#3498db', Gabriel: '#c0392b' };
  const extras = ['#8e44ad', '#16a085', '#f1c40f', '#34495e', '#e84393', '#2ecc71', '#6c5ce7', '#00b894'];
  function corDe(nome, lista) {
    if (cores[nome]) return cores[nome];
    const ex = lista.filter(n => !cores[n]);
    const i = ex.indexOf(nome);
    return i >= 0 ? extras[i % extras.length] : '#95a5a6';
  }

  function nomes() {
    return Object.values(L('participantes') || {}).map(p => (p.nome || '').trim()).filter(Boolean);
  }

  function preencherPessoas() {
    const sel = $('cb-pessoa');
    const atual = sel.value;
    const lista = nomes();
    const html = lista.map(n => `<option value="${n}">${n}</option>`).join('');
    if (sel.innerHTML !== html) {
      sel.innerHTML = html;
      if (lista.includes(atual)) sel.value = atual;
    }
  }

  // 3) Ajusta os campos conforme o tipo escolhido
  function ajustarCampos() {
    const tipo = $('cb-tipo').value;
    const reais = $('cb-reais');
    const qtd = $('cb-qtd');
    reais.style.display = tipo === 'gasto' ? 'none' : '';
    qtd.placeholder = tipo === 'troca' ? 'Quantidade recebida' : tipo === 'gasto' ? 'Quantidade gasta' : 'Não se aplica';
    qtd.disabled = tipo === 'cartao';
    $('cb-moeda').disabled = tipo === 'cartao';
    reais.placeholder = tipo === 'cartao' ? 'Valor pago no cartão (R$)' : 'Valor em R$ pago';
  }
  $('cb-tipo').addEventListener('change', ajustarCampos);
  ajustarCampos();

  // Cotação implícita de uma troca (R$ por unidade da moeda)
  function cotacaoDe(r) {
    return r.tipo === 'troca' && r.qtd > 0 ? r.reais / r.qtd : null;
  }

  // 4) Saldo por pessoa: o que recebeu em troca menos o que gastou em dinheiro
  function calcularSaldos(regs) {
    const saldos = {};
    nomes().forEach(n => { saldos[n] = { Bs: 0, 'US$': 0, reaisTroca: 0, trocaBs: 0, trocaUsd: 0, cartao: 0, Bs_t: 0, US_t: 0 }; });
    regs.forEach(r => {
      const s = saldos[r.pessoa];
      if (!s) return;
      if (r.tipo === 'troca') {
        s[r.moeda] += r.qtd;
        s.reaisTroca += r.reais;
        if (r.moeda === 'Bs') { s.trocaBs += r.qtd; s.Bs_t += r.reais; }
        else { s.trocaUsd += r.qtd; s.US_t += r.reais; }
      } else if (r.tipo === 'gasto') {
        s[r.moeda] -= r.qtd;
      } else if (r.tipo === 'cartao') {
        s.cartao += r.reais;
      }
    });
    return saldos;
  }

  function renderPessoas(regs) {
    pessoasBox.replaceChildren();
    const lista = nomes();
    if (!lista.length) return;
    const saldos = calcularSaldos(regs);
    lista.forEach(n => {
      const s = saldos[n] || {};
      const bloco = document.createElement('div');
      bloco.className = 'pessoa';
      bloco.style.setProperty('--c', corDe(n, lista));

      const nome = document.createElement('div');
      nome.className = 'nome';
      nome.textContent = '👤 ' + n;

      const bs = document.createElement('div');
      bs.className = 'saldo' + (s.Bs < -0.005 ? ' neg' : '');
      bs.textContent = `Bs ${fmtN.format(s.Bs || 0)}`;
      const usd = document.createElement('div');
      usd.className = 'saldo' + ((s['US$'] || 0) < -0.005 ? ' neg' : '');
      usd.textContent = `US$ ${fmtN.format(s['US$'] || 0)}`;

      const info = document.createElement('div');
      info.className = 'info';
      const linhas = [];
      if (s.reaisTroca) linhas.push(`Trocou ${fmtR.format(s.reaisTroca)}`);
      if (s.trocaBs > 0) linhas.push(`Bs: cotação média ${fmtN.format(s.Bs_t / s.trocaBs)}`);
      if (s.trocaUsd > 0) linhas.push(`US$: cotação média ${fmtN.format(s.US_t / s.trocaUsd)}`);
      if (s.cartao) linhas.push(`No cartão: ${fmtR.format(s.cartao)}`);
      info.textContent = linhas.join(' · ') || 'Nenhum câmbio registrado.';

      bloco.append(nome, bs, usd, info);
      pessoasBox.append(bloco);
    });
  }

  function renderLista(regs) {
    listaBox.replaceChildren();
    if (!regs.length) {
      const v = document.createElement('div');
      v.className = 'vazio';
      v.textContent = 'Nenhum registro ainda.';
      listaBox.append(v);
      return;
    }
    regs.slice().sort((a, b) => (b.data + (b.hora || '')).localeCompare(a.data + (a.hora || ''))).forEach(r => {
      const linha = document.createElement('div');
      linha.className = 'reg';
      const txt = document.createElement('div');
      const titulo = r.tipo === 'troca' ? `🔁 ${r.pessoa}: ${fmtR.format(r.reais)} → ${fmtN.format(r.qtd)} ${r.moeda}`
        : r.tipo === 'gasto' ? `💵 ${r.pessoa}: gastou ${fmtN.format(r.qtd)} ${r.moeda}`
        : `💳 ${r.pessoa}: ${fmtR.format(r.reais)} no cartão`;
      const cot = cotacaoDe(r);
      const det = [r.data.split('-').reverse().join('/'), cot ? `cotação ${fmtN.format(cot)}` : '', r.obs || ''].filter(Boolean).join(' · ');
      txt.textContent = titulo;
      const d = document.createElement('div');
      d.className = 'det';
      d.textContent = det;
      txt.append(d);
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = '🗑️';
      del.title = 'Excluir este registro';
      del.addEventListener('click', () => excluir(r.id));
      linha.append(txt, del);
      listaBox.append(linha);
    });
  }

  let registros = [];
  let banco = null, db = null, auth = null;

  function excluir(id) {
    if (!confirm('Excluir este registro de câmbio?')) return;
    if (!db) return alert('Sem conexão com o banco de dados.');
    db.remove(db.ref(banco, 'cambios/' + id)).catch(e => alert('Não foi possível excluir: ' + e.message));
  }

  function atualizar() {
    preencherPessoas();
    renderPessoas(registros);
    renderLista(registros);
  }

  // Registro novo
  $('cb-add').addEventListener('click', () => {
    const pessoa = $('cb-pessoa').value;
    const tipo = $('cb-tipo').value;
    const moeda = $('cb-moeda').value;
    const data = $('cb-data').value;
    const qtd = parseFloat($('cb-qtd').value);
    const reais = parseFloat($('cb-reais').value);
    const obs = $('cb-obs').value.trim();
    const aviso = $('cb-aviso');
    aviso.textContent = '';

    if (!pessoa) return aviso.textContent = 'Escolha a pessoa.';
    if (!data) return aviso.textContent = 'Informe a data.';
    if (tipo !== 'cartao' && !(qtd > 0)) return aviso.textContent = 'Informe a quantidade na moeda.';
    if (tipo === 'troca' && !(reais > 0)) return aviso.textContent = 'Informe o valor em R$ pago na troca.';
    if (tipo === 'cartao' && !(reais > 0)) return aviso.textContent = 'Informe o valor pago no cartão.';
    if (!navigator.onLine) return aviso.textContent = 'Sem internet: o registro precisa de conexão.';
    if (!db) return aviso.textContent = 'Aguarde a conexão com o banco de dados.';
    if (!auth || !auth.currentUser) return aviso.textContent = '⚠️ Entre com uma conta autorizada para registrar.';

    const registro = {
      pessoa, tipo, data,
      hora: new Date().toTimeString().slice(0, 5),
      moeda: tipo === 'cartao' ? 'R$' : moeda,
      qtd: tipo === 'cartao' ? 0 : qtd,
      reais: tipo === 'gasto' ? 0 : reais,
      obs,
      criadoPor: auth.currentUser.email || ''
    };
    db.push(db.ref(banco, 'cambios'), registro)
      .then(() => {
        $('cb-qtd').value = '';
        $('cb-reais').value = '';
        $('cb-obs').value = '';
        aviso.textContent = '✓ Registrado.';
      })
      .catch(e => aviso.textContent = 'Não foi possível registrar: ' + e.message);
  });

  // Banco: registros e a cotação ficam guardados no aparelho
  async function iniciar() {
    try {
      const [app, bd, au] = await Promise.all(['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(BASE + f)));
      db = bd;
      banco = bd.getDatabase(app.getApp());
      auth = au.getAuth(app.getApp());
      bd.onValue(bd.ref(banco, 'cambios'), s => {
        const v = s.val() || {};
        registros = Object.keys(v).map(id => ({ id, ...v[id] }));
        try { localStorage.setItem('lapaz_cambios', JSON.stringify(v)); } catch (e) {}
        atualizar();
      });
    } catch (e) {
      // Sem conexão: mostra o que foi guardado
      const v = L('cambios') || {};
      registros = Object.keys(v).map(id => ({ id, ...v[id] }));
      atualizar();
    }
  }

  window.addEventListener('load', () => {
    const v = L('cambios') || {};
    registros = Object.keys(v).map(id => ({ id, ...v[id] }));
    atualizar();
    iniciar();
    setInterval(preencherPessoas, 2000);
  });
})();
