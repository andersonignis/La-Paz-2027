// Anotações salvas do diário recolhidas por padrão, com botão para expandir
(function () {
  document.head.insertAdjacentHTML('beforeend', `<style>
#anotacoes-recolhidas { margin-top: 12px; }
#anotacoes-recolhidas > summary {
  list-style: none; cursor: pointer; padding: 9px 12px; border-radius: 8px;
  background: #eaf4f1; color: #0e6655; font-weight: bold; font-size: 0.92rem;
  display: flex; justify-content: space-between; align-items: center;
}
#anotacoes-recolhidas > summary::-webkit-details-marker { display: none; }
#anotacoes-recolhidas > summary::after { content: '▼ Mostrar'; font-size: 0.8rem; font-weight: normal; }
#anotacoes-recolhidas[open] > summary::after { content: '▲ Recolher'; }
@media (prefers-color-scheme: dark) {
  #anotacoes-recolhidas > summary { background: #22372f; color: #8fe0c6; }
}
</style>`);

  function montar() {
    const caixa = document.getElementById('rv-diario');
    if (!caixa || document.getElementById('anotacoes-recolhidas')) return;
    const det = document.createElement('details');
    det.id = 'anotacoes-recolhidas';
    const resumo = document.createElement('summary');
    resumo.textContent = '📖 Anotações salvas';
    det.append(resumo);
    // Move a caixa existente para dentro da recolhível (sem recriar o conteúdo)
    caixa.before(det);
    det.append(caixa);
  }

  window.addEventListener('load', () => setTimeout(montar, 1200));
})();
