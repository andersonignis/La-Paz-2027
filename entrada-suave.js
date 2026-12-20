// Efeito de entrada suave: seções fora da tela deslizam ao aparecer; nada atrasa o uso
(function () {
  document.head.insertAdjacentHTML('beforeend', `<style>
@media (prefers-reduced-motion: no-preference) {
  .entrada-pendente { opacity: 0; transform: translateY(14px); }
  .entrada-feita {
    opacity: 1; transform: none;
    transition: opacity .45s ease-out, transform .45s ease-out;
  }
}
</style>`);

  if (!('IntersectionObserver' in window)) return;

  window.addEventListener('load', () => {
    const secoes = Array.from(document.querySelectorAll('.container > section[id]'));
    const limite = window.innerHeight * 0.9;

    // Só as seções que começam abaixo da dobra: as visíveis na abertura não mudam
    const abaixo = secoes.filter(s => s.getBoundingClientRect().top > limite);
    if (!abaixo.length) return;

    abaixo.forEach(s => s.classList.add('entrada-pendente'));

    const observador = new IntersectionObserver(entradas => {
      entradas.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.remove('entrada-pendente');
        e.target.classList.add('entrada-feita');
        observador.unobserve(e.target);
      });
    }, { threshold: 0.08 });

    abaixo.forEach(s => observador.observe(s));
  });
})();
