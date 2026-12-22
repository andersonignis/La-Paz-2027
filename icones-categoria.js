// Coluna à esquerda com o ícone da categoria nas tabelas de Orçamento e Despesas (sem título)
(function () {
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const ICONES = { 'Alimentação': '🍽️', 'Transporte': '🚕', 'Hospedagem': '🏨', 'Passeios': '🗺️', 'Compras': '🛍️', 'Outros': '📦' };

  document.head.insertAdjacentHTML('beforeend', `<style>
th.col-cat, td.col-cat { width: 40px; min-width: 40px; max-width: 40px; text-align: center; padding-left: 4px !important; padding-right: 4px !important; }
th.col-cat { background-color: #e2e8f0; }
td.col-cat { font-size: 1.25rem; line-height: 1; }
@media (prefers-color-scheme: dark) {
  th.col-cat { background-color: #3d5166 !important; }
}
</style>`);

  // Desenha a coluna em uma tabela. O botão Editar de cada linha traz o id do item.
  function montar(tabelaId, cacheCategorias, seletorBotao) {
    const tab = document.getElementById(tabelaId);
    if (!tab) return;
    const table = tab.closest('table');
    const cats = L(cacheCategorias) || {};

    const trCab = table && table.querySelector('thead tr');
    if (trCab && !trCab.querySelector('.col-cat')) {
      const th = document.createElement('th');
      th.className = 'col-cat';
      th.setAttribute('aria-hidden', 'true');
      trCab.prepend(th);
    }

    tab.querySelectorAll('tr').forEach(tr => {
      const btn = tr.querySelector(seletorBotao);
      if (!btn) return; // linhas de aviso ("Nenhum item...") não têm botão
      const id = btn.getAttribute('data-id');
      const icone = ICONES[cats[id]] || '';
      let td = tr.querySelector(':scope > td.col-cat');
      if (!td) {
        td = document.createElement('td');
        td.className = 'col-cat';
        tr.prepend(td);
      }
      if (td.textContent !== icone) td.textContent = icone;
    });
  }

  function ciclo() {
    montar('tabela-orcamento', 'categoriasOrcamento', '.btn-edit-tabela-orcamento');
    montar('tabela-despesas', 'categorias', '.btn-edit-tabela-despesas');
  }

  window.addEventListener('load', () => {
    setTimeout(() => {
      ciclo();
      setInterval(ciclo, 1000);
    }, 1500);
  });
})();
