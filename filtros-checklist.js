// Filtros no checklist: por pessoa e por status (falta fazer / já fez / pendentes / concluídos)
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const nomes = () => Object.values(L('participantes') || {}).map(p => (p.nome || '').trim()).filter(Boolean);

  document.head.insertAdjacentHTML('beforeend', `<style>
#filtro-checklist { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:10px 0 14px; background:#f8f9fa; border:1px solid #e2e8f0; border-radius:8px; padding:10px; }
#filtro-checklist label { font-size:0.85rem; font-weight:bold; color:#4a5568; }
#filtro-checklist select { padding:7px 8px; border:1px solid #ccc; border-radius:6px; font:inherit; background:#fff; color:#2c3e50; }
#filtro-checklist button { padding:7px 12px; background:#95a5a6; color:#fff; border:none; border-radius:8px; font-weight:bold; }
@media (prefers-color-scheme: dark) {
  #filtro-checklist { background:#2a3744; border-color:#36485a; }
  #filtro-checklist label { color:#e4e9ee; }
  #filtro-checklist select { background:#1b2530; color:#e4e9ee; border-color:#41566b; }
}
</style>`);

  const barra = document.createElement('div');
  barra.id = 'filtro-checklist';
  barra.innerHTML = `
    <label>Pessoa
      <select id="fc-pessoa"><option value="">Todas</option></select>
    </label>
    <label>Status
      <select id="fc-status"></select>
    </label>
    <button type="button" id="fc-limpar">Limpar</button>`;

  const alvo = $('details-checklist-pendentes');
  if (!alvo) return;
  alvo.insertAdjacentElement('beforebegin', barra);

  // Opções de status conforme a pessoa escolhida
  function preencherStatus(padrao) {
    const pessoa = $('fc-pessoa').value;
    const sel = $('fc-status');
    const opcoes = pessoa
      ? [['falta', 'Falta fazer'], ['ja', 'Já fez'], ['', 'Todos']]
      : [['', 'Todos'], ['pendente', 'Pendentes'], ['concluido', 'Concluídos']];
    sel.innerHTML = opcoes.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
    sel.value = padrao !== undefined ? padrao : opcoes[0][0];
  }

  function preencherPessoas() {
    const sel = $('fc-pessoa');
    const atual = sel.value;
    const lista = nomes();
    const novoHtml = '<option value="">Todas</option>' + lista.map(n => `<option value="${n}">${n}</option>`).join('');
    if (sel.innerHTML !== novoHtml) {
      sel.innerHTML = novoHtml;
      sel.value = lista.includes(atual) ? atual : '';
    }
  }

  // Lê o estado direto das bolinhas da tela: "feito" = a pessoa já marcou o item
  function aplicar() {
    const pessoa = $('fc-pessoa').value;
    const status = $('fc-status').value;
    const itens = document.querySelectorAll('#lista-checklist .checklist-item, #lista-checklist-concluidos .checklist-item');

    itens.forEach(item => {
      const concluido = item.parentElement && item.parentElement.id === 'lista-checklist-concluidos';
      let mostrar = true;

      if (!pessoa) {
        if (status === 'pendente') mostrar = !concluido;
        if (status === 'concluido') mostrar = concluido;
      } else {
        const bolinha = [...item.querySelectorAll('.dots-pessoa .dot')].find(d => d.dataset.nome === pessoa);
        if (bolinha) {
          const ja = bolinha.classList.contains('feito');
          if (status === 'falta') mostrar = !ja;
          if (status === 'ja') mostrar = ja;
        }
      }
      item.style.display = mostrar ? '' : 'none';
    });
  }

  $('fc-pessoa').addEventListener('change', () => {
    // Ao escolher uma pessoa, o padrão passa a ser "Falta fazer"
    preencherStatus($('fc-pessoa').value ? 'falta' : '');
    aplicar();
  });
  $('fc-status').addEventListener('change', aplicar);
  $('fc-limpar').addEventListener('click', () => {
    $('fc-pessoa').value = '';
    preencherStatus('');
    aplicar();
  });

  preencherPessoas();
  preencherStatus('');

  // A lista é redesenhada pelo site e pela cópia offline: reaplica o filtro periodicamente
  window.addEventListener('load', () => {
    setInterval(() => { preencherPessoas(); aplicar(); }, 1000);
  });
})();
