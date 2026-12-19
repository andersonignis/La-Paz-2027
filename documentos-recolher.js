// Seção Documentos recolhida por padrão, com botão para expandir e recolher
(function () {
  document.head.insertAdjacentHTML('beforeend', `<style>
#docs-recolhido { margin: 0 0 12px; }
#docs-recolhido > summary {
  list-style: none; cursor: pointer; padding: 12px 14px; border-radius: 8px;
  background: #f3e8fb; color: #6c3483; font-weight: bold; font-size: 1rem; border-left: 4px solid #8e44ad;
  display: flex; justify-content: space-between; align-items: center;
}
#docs-recolhido > summary::-webkit-details-marker { display: none; }
#docs-recolhido > summary::after { content: '▼ Mostrar'; font-size: 0.85rem; }
#docs-recolhido[open] > summary::after { content: '▲ Recolher'; }
@media (prefers-color-scheme: dark) {
  #docs-recolhido > summary { background: #3a2a4a; color: #e4d4f4; }
}
</style>`);

  function montar() {
    const sec = document.getElementById('documentos');
    if (!sec || document.getElementById('docs-recolhido')) return;
    const h2 = sec.querySelector('h2');
    if (!h2) return;

    const det = document.createElement('details');
    det.id = 'docs-recolhido';
    const resumo = document.createElement('summary');
    resumo.textContent = '📁 Documentos e Ingressos';
    det.append(resumo);

    // Move tudo que vem depois do título para dentro da caixa (sem recriar os elementos)
    while (h2.nextSibling) det.append(h2.nextSibling);
    sec.append(det);
  }

  // Espera o site montar a seção (formulários e cartões) antes de agrupar
  window.addEventListener('load', () => setTimeout(montar, 1500));
})();
