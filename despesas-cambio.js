// Despesas: guarda a cotação do momento de cada lançamento e mostra totais por moeda original
const $ = id => document.getElementById(id);

document.head.insertAdjacentHTML('beforeend', `<style>
#total-moedas { display:flex; gap:10px; flex-wrap:wrap; margin:0 0 18px; }
#total-moedas div { flex:1; min-width:140px; background:#fff; border:1px solid #e2e8f0; border-top:4px solid #16a085; border-radius:8px; padding:8px 10px; text-align:center; }
#total-moedas small { display:block; font-size:0.7rem; text-transform:uppercase; color:#7f8c8d; font-weight:bold; }
#total-moedas b { font-size:1rem; color:#2c3e50; }
@media (prefers-color-scheme: dark) {
  #total-moedas div { background:#2a3744; border-color:#36485a; }
  #total-moedas b { color:#e4e9ee; }
}
</style>`);

let despesas = {}, cotacoes = {}, cambio = { bs: 0.85, usd: 5.5 }, cambioCarregado = false;

const conv = (valor, moeda, c) => {
  const n = parseFloat(valor) || 0;
  if (moeda === 'Bs') return n * c.bs;
  if (moeda === 'US$') return n * c.usd;
  return n;
};

function criarBoxTotais() {
  const box = document.createElement('div');
  box.id = 'total-moedas';
  box.innerHTML = `
    <div><small>Gasto em R$</small><b id="tm-brl">R$ 0.00</b></div>
    <div><small>Gasto em Bs</small><b id="tm-bs">Bs 0.00</b></div>
    <div><small>Gasto em US$</small><b id="tm-usd">US$ 0.00</b></div>`;
  const cartoes = document.querySelector('#despesas > div[style*="display: flex"]');
  if (cartoes) cartoes.insertAdjacentElement('afterend', box);
  return box;
}

function aplicar() {
  const ids = Object.keys(despesas);

  // Total geral em R$ (usado pelo saldo), convertendo cada gasto pela sua cotação
  let totalBRL = 0;
  // Totais por moeda original: só entram gastos lançados naquela moeda
  let somaBRL = 0, somaBs = 0, somaUSD = 0;

  ids.forEach(id => {
    const d = despesas[id];
    const c = cotacoes[id] || cambio;
    const brl = conv(d.valor, d.moeda, c);
    totalBRL += brl;
    if (d.moeda === 'Bs') somaBs += brl / c.bs;         // volta para Bs pela própria cotação
    else if (d.moeda === 'US$') somaUSD += brl / c.usd; // volta para US$ pela própria cotação
    else somaBRL += brl;                                 // gasto originalmente em R$
  });

  // Linhas da tabela: valor em R$ com a cotação guardada de cada despesa
  document.querySelectorAll('#tabela-despesas tr').forEach(tr => {
    const btn = tr.querySelector('.btn-edit-tabela-despesas');
    if (!btn) return;
    const id = btn.dataset.id;
    const d = despesas[id];
    if (!d) return;
    const c = cotacoes[id] || cambio;
    const celula = tr.children[2];
    if (!celula) return;
    celula.replaceChildren();
    const forte = document.createElement('strong');
    forte.textContent = `R$ ${conv(d.valor, d.moeda, c).toFixed(2)}`;
    const nota = document.createElement('small');
    nota.style.cssText = 'display:block;color:#7f8c8d;font-size:0.72rem;';
    nota.textContent = `câmbio: 1 Bs = ${c.bs.toFixed(2)} · 1 US$ = ${c.usd.toFixed(2)}`;
    celula.append(forte, nota);
  });

  // Cartão principal continua com o total geral em R$ (é ele que alimenta o saldo)
  if ($('total-despesa')) $('total-despesa').innerText = totalBRL.toFixed(2);

  const box = $('total-moedas') || criarBoxTotais();
  $('tm-brl').textContent = `R$ ${somaBRL.toFixed(2)}`;
  $('tm-bs').textContent = `Bs ${somaBs.toFixed(2)}`;
  $('tm-usd').textContent = `US$ ${somaUSD.toFixed(2)}`;
  box.hidden = !ids.length;
}

// Dá a cada despesa sem cotação guardada a cotação atual (feito por um usuário autorizado)
function garantirCotacoes() {
  if (!cambioCarregado || !auth.currentUser) return;
  const faltando = Object.keys(despesas).filter(id => !cotacoes[id]);
  if (!faltando.length) return;
  const novas = {};
  faltando.forEach(id => {
    novas[id] = { bs: cambio.bs, usd: cambio.usd, data: new Date().toISOString() };
  });
  update(ref(db, 'cotacoes'), novas).catch(e => console.warn('Cotação não salva:', e.message));
}

const base = 'https://www.gstatic.com/firebasejs/10.8.1/';
const [{ getApp }, { getDatabase, ref, onValue, update }, { getAuth, onAuthStateChanged }] = await Promise.all(
  ['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(base + f)));

const db = getDatabase(getApp());
const auth = getAuth(getApp());

const depois = fn => setTimeout(fn, 0); // roda depois da tabela ser redesenhada pelo código principal

onValue(ref(db, 'cambio'), s => {
  const v = s.val();
  if (v) {
    cambio = { bs: parseFloat(v.bs) || 0.85, usd: parseFloat(v.usd) || 5.5 };
    cambioCarregado = true;
  }
  garantirCotacoes();
  depois(aplicar);
});
onValue(ref(db, 'despesas'), s => {
  despesas = s.val() || {};
  garantirCotacoes();
  depois(aplicar);
});
onValue(ref(db, 'cotacoes'), s => {
  cotacoes = s.val() || {};
  depois(aplicar);
});
onAuthStateChanged(auth, () => garantirCotacoes());
