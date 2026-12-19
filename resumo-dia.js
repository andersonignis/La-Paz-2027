// Resumo do dia: atividades de hoje e pendências do checklist por pessoa
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';

  document.head.insertAdjacentHTML('beforeend', `<style>
#resumo-dia { background:#ffffff; border:1px solid #e2e8f0; border-left:6px solid #34495e; border-radius:12px;
  padding:12px 14px; margin:0 0 16px; box-shadow:0 2px 8px rgba(20,40,60,.08); }
#resumo-dia .titulo { font-size:1rem; font-weight:800; color:#2c3e50; }
#resumo-dia .linha { font-size:0.92rem; color:#4a5568; margin-top:6px; overflow-wrap:anywhere; }
#resumo-dia .proximas { margin:8px 0 0; padding:0; list-style:none; }
#resumo-dia .proximas li { font-size:0.92rem; color:#2c3e50; padding:4px 0; border-bottom:1px dashed #e2e8f0; }
#resumo-dia .proximas li:last-child { border-bottom:none; }
#resumo-dia .falta { display:flex; flex-wrap:wrap; gap:6px; margin-top:6px; }
#resumo-dia .falta span { background:#eef2f6; color:#2c3e50; border-radius:12px; padding:3px 10px; font-size:0.82rem; font-weight:bold; }
#resumo-dia .ok { color:#1e8449; font-weight:bold; }
@media (prefers-color-scheme: dark) {
  #resumo-dia { background:#2a3744; border-color:#36485a; }
  #resumo-dia .titulo, #resumo-dia .proximas li { color:#e4e9ee; }
  #resumo-dia .linha { color:#c3ceda; }
  #resumo-dia .proximas li { border-color:#41566b; }
  #resumo-dia .falta span { background:#33445a; color:#e4e9ee; }
}
</style>`);

  const card = document.createElement('div');
  card.id = 'resumo-dia';
  const container = document.querySelector('.container');
  if (!container) return;
  const modo = $('modo-agora');
  if (modo) modo.insertAdjacentElement('afterend', card);
  else container.prepend(card);

  function el(tag, texto, classe) {
    const e = document.createElement(tag);
    if (texto) e.textContent = texto;
    if (classe) e.className = classe;
    return e;
  }

  function render() {
    const hoje = new Date().toLocaleDateString('sv-SE');
    const dataBR = hoje.split('-').reverse().join('/');
    const roteiro = L('roteiro') || {};
    const itens = L('checklist') || {};
    const marcas = L('checklistPessoa') || {};
    const nomes = Object.values(L('participantes') || {}).map(p => (p.nome || '').trim()).filter(Boolean);

    const doDia = Object.values(roteiro)
      .filter(a => a.data === hoje)
      .sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
    const feitas = doDia.filter(a => a.concluido).length;
    const pendentes = doDia.filter(a => !a.concluido);

    const pendItens = Object.keys(itens).filter(id => !itens[id].concluido);

    card.replaceChildren();
    card.append(el('div', `📅 Resumo de hoje · ${dataBR}`, 'titulo'));

    if (!doDia.length) {
      card.append(el('div', 'Nenhuma atividade programada para hoje.', 'linha'));
    } else {
      card.append(el('div', `Atividades: ${feitas} de ${doDia.length} feitas`, 'linha'));
      if (pendentes.length) {
        const lista = el('ul', '', 'proximas');
        pendentes.slice(0, 3).forEach(a => {
          const li = el('li', `⏰ ${a.hora || ''} · ${a.desc || ''}`);
          lista.append(li);
        });
        if (pendentes.length > 3) lista.append(el('li', `+ ${pendentes.length - 3} atividades`));
        card.append(lista);
      }
    }

    if (nomes.length && pendItens.length) {
      card.append(el('div', `✅ Checklist: ${pendItens.length} itens pendentes`, 'linha'));
      const falta = el('div', '', 'falta');
      nomes.forEach(n => {
        const qtd = pendItens.filter(id => !(marcas[id] || {})[n]).length;
        falta.append(el('span', `${n}: ${qtd}`));
      });
      card.append(falta);
    } else if (nomes.length && Object.keys(itens).length) {
      card.append(el('div', '✅ Checklist em dia!', 'linha ok'));
    }
  }

  // Mantém o checklist por pessoa atualizado quando houver internet
  async function ouvirBanco() {
    if (!navigator.onLine) return;
    try {
      const [app, db] = await Promise.all(['firebase-app.js', 'firebase-database.js'].map(f => import(BASE + f)));
      const banco = db.getDatabase(app.getApp());
      db.onValue(db.ref(banco, 'checklistPessoa'), s => {
        try { localStorage.setItem('lapaz_checklistPessoa', JSON.stringify(s.val() || {})); } catch (e) {}
        render();
      });
      db.onValue(db.ref(banco, 'checklist'), s => {
        try { localStorage.setItem('lapaz_checklist', JSON.stringify(s.val() || {})); } catch (e) {}
        render();
      });
    } catch (e) {
      // Sem conexão: usa as cópias salvas
    }
  }

  render();
  window.addEventListener('load', () => {
    render();
    ouvirBanco();
    setInterval(render, 60000);
  });
})();
