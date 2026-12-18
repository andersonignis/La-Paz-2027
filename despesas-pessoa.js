// Despesas: cartões de totais menores e resumo por pessoa (pagou e gastou)
const $ = id => document.getElementById(id);

document.head.insertAdjacentHTML('beforeend', `<style>
/* Cartões de totais menores */
#despesas > div[style*="display: flex"] > div { padding: 8px 6px !important; min-width: 0 !important; }
#despesas > div[style*="display: flex"] > div > span { font-size: 0.66rem !important; }
#despesas > div[style*="display: flex"] > div > div { font-size: 1.05rem !important; margin-top: 3px !important; }
#despesas > div[style*="display: flex"] > div > div span { font-size: inherit !important; }

/* Resumo por pessoa */
#pessoas-despesas { margin: 10px 0 20px; }
#pessoas-despesas .titulo { font-size: 0.85rem; font-weight: bold; color: #4a5568; margin-bottom: 6px; }
#pessoas-despesas .chips { display: flex; flex-wrap: wrap; gap: 6px; }
#pessoas-despesas .chip { background: #f7f9fb; border: 1px solid #dfe6ee; border-left: 4px solid #95a5a6; border-radius: 8px; padding: 5px 9px; font-size: 0.78rem; color: #2c3e50; }
#pessoas-despesas .chip.ok { border-left-color: #27ae60; }
#pessoas-despesas .chip.neg { border-left-color: #c0392b; }
#pessoas-despesas .chip b { display: block; font-size: 0.85rem; }
@media (prefers-color-scheme: dark) {
  #pessoas-despesas .titulo { color: #c3ceda; }
  #pessoas-despesas .chip { background: #2a3744; border-color: #36485a; color: #e4e9ee; }
}
</style>`);

let participantes = {}, despesas = {}, cambio = { bs: 0.85, usd: 5.5 };

const conv = (valor, moeda) => {
  const n = parseFloat(valor) || 0;
  if (moeda === 'Bs') return n * cambio.bs;
  if (moeda === 'US$') return n * cambio.usd;
  return n;
};

function calcular() {
  const nomes = Object.values(participantes).map(p => (p.nome || '').trim()).filter(Boolean);
  const r = {};
  nomes.forEach(n => r[n] = { pago: 0, gasto: 0 });

  Object.values(despesas).forEach(d => {
    const total = conv(d.valor, d.moeda);
    const pagador = (d.pagador || '').trim();
    if (r[pagador]) r[pagador].pago += total;

    const div = (d.dividido || 'Todos do grupo').trim();
    let consumidores = div === 'Todos do grupo'
      ? nomes
      : div.split(',').map(s => s.trim()).filter(s => nomes.includes(s));
    if (!consumidores.length) consumidores = nomes;

    const cota = total / consumidores.length;
    consumidores.forEach(n => { if (r[n]) r[n].gasto += cota; });
  });
  return { nomes, r };
}

function renderizar() {
  let caixa = $('pessoas-despesas');
  if (!caixa) {
    caixa = document.createElement('div');
    caixa.id = 'pessoas-despesas';
    const cartoes = document.querySelector('#despesas > div[style*="display: flex"]');
    if (!cartoes) return;
    cartoes.insertAdjacentElement('afterend', caixa);
  }
  caixa.replaceChildren();

  const { nomes, r } = calcular();
  if (!nomes.length) return;

  const titulo = document.createElement('div');
  titulo.className = 'titulo';
  titulo.textContent = '👥 Por pessoa';
  caixa.append(titulo);

  const chips = document.createElement('div');
  chips.className = 'chips';
  nomes.forEach(n => {
    const saldo = r[n].pago - r[n].gasto;
        const chip = document.createElement('div');
    chip.className = 'chip';
    const cor = window.corPessoa ? window.corPessoa(n) : ({ Anderson: '#27ae60', Vera: '#e67e22', Felipe: '#3498db', Gabriel: '#c0392b' }[n] || '#95a5a6');
    chip.style.borderLeftColor = cor;
    const nomeEl = document.createElement('b');
    nomeEl.textContent = `👤 ${n}`;
    nomeEl.style.color = cor;
    chip.append(nomeEl);
    chip.append(`pagou R$ ${r[n].pago.toFixed(2)} · gastou R$ ${r[n].gasto.toFixed(2)}`);
    chips.append(chip);
  });
  caixa.append(chips);
}

const base = 'https://www.gstatic.com/firebasejs/10.8.1/';
const [{ getApp }, { getDatabase, ref, onValue }] = await Promise.all(
  ['firebase-app.js', 'firebase-database.js'].map(f => import(base + f)));

const db = getDatabase(getApp());
onValue(ref(db, 'participantes'), s => { participantes = s.val() || {}; renderizar(); });
onValue(ref(db, 'despesas'), s => { despesas = s.val() || {}; renderizar(); });
onValue(ref(db, 'cambio'), s => {
  const v = s.val();
  if (v) cambio = { bs: parseFloat(v.bs) || 0.85, usd: parseFloat(v.usd) || 5.5 };
  renderizar();
});
