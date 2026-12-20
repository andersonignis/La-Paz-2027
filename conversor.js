// Conversor rápido: usa os mesmos valores do câmbio (Bs e US$) e mostra o equivalente nas três moedas
(function () {
  const $ = id => document.getElementById(id);
  const CHAVE = 'lapaz_conversor';

  document.head.insertAdjacentHTML('beforeend', `<style>
#conversor { width:100%; margin-top:10px; padding-top:10px; border-top:1px dashed #9fd9c4; display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
#conversor .rotulo { font-weight:bold; color:#16a085; }
#conversor select, #conversor input { padding:7px 8px; border:1px solid #ccc; border-radius:6px; font:inherit; background:#fff; color:#2c3e50; }
#conversor input { width:120px; }
#conversor .resultado { width:100%; display:flex; flex-wrap:wrap; gap:8px; margin-top:4px; }
#conversor .resultado div { background:#fff; border:1px solid #d5f0e6; border-radius:8px; padding:6px 10px; font-size:0.9rem; color:#2c3e50; font-variant-numeric: tabular-nums; }
#conversor .resultado small { display:block; font-size:0.7rem; color:#7f8c8d; text-transform:uppercase; }
@media (prefers-color-scheme: dark) {
  #conversor { border-color:#2f6b57; }
  #conversor .rotulo { color:#5fd3b0; }
  #conversor select, #conversor input { background:#1b2530; color:#e4e9ee; border-color:#41566b; }
  #conversor .resultado div { background:#2a3744; border-color:#2f6b57; color:#e4e9ee; }
}
@media (max-width: 600px) {
  #conversor input { width:100px; }
}
</style>`);

  const painel = $('area-financeira');
  if (!painel) return;

  const caixa = document.createElement('div');
  caixa.id = 'conversor';
  caixa.innerHTML = `
    <span class="rotulo">🔁 Conversor</span>
    <select id="conv-moeda" aria-label="Moeda">
      <option value="R$">R$</option>
      <option value="Bs">Bs</option>
      <option value="US$">US$</option>
    </select>
    <input type="number" id="conv-valor" step="0.01" min="0" placeholder="Valor">
    <div class="resultado" id="conv-resultado"></div>`;
  painel.append(caixa);

  const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const numero = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Lê as cotações dos campos já existentes (mesmos valores do câmbio)
  function cotacoes() {
    const bs = parseFloat(($('cotacao-bs') || {}).value) || 0.85;
    const usd = parseFloat(($('cotacao-usd') || {}).value) || 5.5;
    return { bs, usd };
  }

  function calcular() {
    const moeda = $('conv-moeda').value;
    const valor = parseFloat($('conv-valor').value);
    const res = $('conv-resultado');
    res.replaceChildren();
    if (!valor || valor <= 0) return;

    const { bs, usd } = cotacoes();
    // Converte tudo para R$ primeiro e depois para as outras moedas
    let emReais;
    if (moeda === 'Bs') emReais = valor * bs;
    else if (moeda === 'US$') emReais = valor * usd;
    else emReais = valor;

    const saidas = [
      ['R$', reais.format(emReais)],
      ['Bs', 'Bs ' + numero.format(emReais / bs)],
      ['US$', 'US$ ' + numero.format(emReais / usd)]
    ].filter(([m]) => m !== moeda);

    saidas.forEach(([m, texto]) => {
      const d = document.createElement('div');
      const rot = document.createElement('small');
      rot.textContent = m;
      d.append(rot, document.createTextNode(texto));
      res.append(d);
    });
  }

  // Lembra o último valor e a moeda escolhidos
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE)) || {};
    if (salvo.moeda) $('conv-moeda').value = salvo.moeda;
    if (salvo.valor) $('conv-valor').value = salvo.valor;
  } catch (e) {}

  function salvar() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify({ moeda: $('conv-moeda').value, valor: $('conv-valor').value }));
    } catch (e) {}
  }

  $('conv-moeda').addEventListener('change', () => { salvar(); calcular(); });
  $('conv-valor').addEventListener('input', () => { salvar(); calcular(); });

  // Se a cotação mudar, o conversor acompanha
  ['cotacao-bs', 'cotacao-usd'].forEach(id => {
    const campo = $(id);
    if (campo) campo.addEventListener('input', calcular);
  });
  setInterval(calcular, 2000);
  calcular();
})();
