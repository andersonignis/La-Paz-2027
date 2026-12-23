// Histórico de gastos por dia: botão no cabeçalho de Despesas que abre uma janela sobreposta
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';
  const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  document.head.insertAdjacentHTML('beforeend', `<style>
#historico-overlay { position:fixed; inset:0; background:rgba(0,0,0,.55); z-index:10001; display:flex; align-items:center; justify-content:center; padding:16px; }
#historico-caixa { background:#fff; color:#2c3e50; width:100%; max-width:520px; max-height:80vh; overflow-y:auto; border-radius:12px; padding:16px; box-shadow:0 10px 30px rgba(0,0,0,.35); }
#historico-caixa h3 { margin:0 0 4px; font-size:1.1rem; }
#historico-caixa .sub { font-size:0.85rem; color:#7f8c8d; margin-bottom:12px; }
#historico-caixa .dia { display:grid; grid-template-columns: 56px 1fr 110px; align-items:center; gap:8px; margin:8px 0; font-size:0.9rem; }
#historico-caixa .barra { height:16px; background:#eef2f6; border-radius:8px; overflow:hidden; }
#historico-caixa .barra > div { height:100%; background:linear-gradient(90deg,#d35400,#e67e22); border-radius:8px; }
#historico-caixa .valor { text-align:right; font-variant-numeric: tabular-nums; font-weight:bold; }
#historico-caixa .total { margin-top:14px; padding-top:10px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; font-weight:bold; }
#historico-caixa .vazio { color:#7f8c8d; font-style:italic; }
#historico-caixa .fechar { margin-top:14px; width:100%; padding:10px; border:none; border-radius:8px; background:#95a5a6; color:#fff; font-weight:bold; }
@media (prefers-color-scheme: dark) {
  #historico-caixa { background:#2a3744; color:#e4e9ee; }
  #historico-caixa .barra { background:#33445a; }
  #historico-caixa .valor, #historico-caixa .total { color:#f2f6fa; }
  #historico-caixa .total { border-color:#41566b; }
}
</style>`);

  const cabecalho = document.querySelector('#despesas h2 .no-print');
  if (!cabecalho) return;
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'btn-export';
  botao.id = 'btn-historico';
  botao.textContent = '📊';
  botao.title = 'Gastos por dia';
  cabecalho.prepend(botao);

  // Valor de uma despesa em R$, pela cotação guardada no momento do lançamento
  function emReais(d, id, cotacoes, cambio) {
    const c = d.cotacaoLanc || cotacoes[id] || cambio;
    const n = parseFloat(d.valor) || 0;
    if (d.moeda === 'Bs') return n * c.bs;
    if (d.moeda === 'US$') return n * c.usd;
    return n;
  }

  function montarDados() {
    const despesas = L('despesas') || {};
    const cotacoes = L('cotacoes') || {};
    const cambioRaw = L('cambio') || {};
    const cambio = { bs: parseFloat(cambioRaw.bs) || 0.85, usd: parseFloat(cambioRaw.usd) || 5.5 };
    const porDia = {};
    Object.keys(despesas).forEach(id => {
      const d = despesas[id];
      if (!d.data) return;
      porDia[d.data] = (porDia[d.data] || 0) + emReais(d, id, cotacoes, cambio);
    });
    return porDia;
  }

  function abrir() {
    const antigo = $('historico-overlay');
    if (antigo) antigo.remove();
    const porDia = montarDados();
    const dias = Object.keys(porDia).sort();

    const overlay = document.createElement('div');
    overlay.id = 'historico-overlay';
    const caixa = document.createElement('div');
    caixa.id = 'historico-caixa';

    const h3 = document.createElement('h3');
    h3.textContent = '📊 Gastos por dia';
    const sub = document.createElement('div');
    sub.className = 'sub';
    sub.textContent = 'Valores em R$, convertidos pela cotação de cada lançamento';
    caixa.append(h3, sub);

    if (!dias.length) {
      const v = document.createElement('div');
      v.className = 'vazio';
      v.textContent = 'Nenhum gasto lançado ainda.';
      caixa.append(v);
    } else {
      const maior = Math.max(...dias.map(d => porDia[d]), 1);
      let total = 0;
      dias.forEach(dia => {
        const valor = porDia[dia];
        total += valor;
        const linha = document.createElement('div');
        linha.className = 'dia';
        const data = document.createElement('div');
        data.textContent = dia.split('-').reverse().slice(0, 2).join('/');
        const barra = document.createElement('div');
        barra.className = 'barra';
        const preench = document.createElement('div');
        preench.style.width = Math.max(2, (valor / maior) * 100) + '%';
        barra.append(preench);
        const v = document.createElement('div');
        v.className = 'valor';
        v.textContent = fmt.format(valor);
        linha.append(data, barra, v);
        caixa.append(linha);
      });
      const rodape = document.createElement('div');
      rodape.className = 'total';
      rodape.append(document.createTextNode('Total'), document.createTextNode(fmt.format(total)));
      caixa.append(rodape);
    }

    const fechar = document.createElement('button');
    fechar.type = 'button';
    fechar.className = 'fechar';
    fechar.textContent = 'Fechar';
    fechar.addEventListener('click', () => overlay.remove());
    caixa.append(fechar);

    overlay.append(caixa);
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
    document.body.append(overlay);
  }

  botao.addEventListener('click', abrir);

  // Mantém despesas, câmbio e cotações guardadas no aparelho quando há internet
  async function ouvirBanco() {
    if (!navigator.onLine) return;
    try {
      const [app, db] = await Promise.all(['firebase-app.js', 'firebase-database.js'].map(f => import(BASE + f)));
      const banco = db.getDatabase(app.getApp());
      ['despesas', 'cambio', 'cotacoes'].forEach(caminho => {
        db.onValue(db.ref(banco, caminho), s => {
          try { localStorage.setItem('lapaz_' + caminho, JSON.stringify(s.val() || {})); } catch (e) {}
        });
      });
    } catch (e) {
      // Sem conexão: usa as cópias salvas
    }
  }
  window.addEventListener('load', ouvirBanco);
})();
