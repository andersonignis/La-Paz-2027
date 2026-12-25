// Tocar numa atividade da Agenda leva ao mesmo item no Roteiro (abre o menu e destaca o card)
(function () {
  document.head.insertAdjacentHTML('beforeend', `<style>
.timeline-ocupado { cursor: pointer; }
.card-roteiro.destaque-roteiro {
  outline: 3px solid #2980b9;
  outline-offset: 2px;
  animation: destaque-pulso 1.2s ease 2;
}
@keyframes destaque-pulso {
  0%, 100% { box-shadow: 0 0 0 0 rgba(41,128,185,.5); }
  50%      { box-shadow: 0 0 0 10px rgba(41,128,185,0); }
}
</style>`);

  document.addEventListener('click', e => {
    // Botões e links da agenda (calendário, editar, concluir) continuam com a função própria
    if (e.target.closest('button, a')) return;

    const item = e.target.closest('.timeline-ocupado');
    if (!item) return;

    const botaoId = item.querySelector('.btn-agenda-edit[data-id]');
    if (!botaoId) return;
    const id = botaoId.getAttribute('data-id');

    const alvo = document.querySelector(`.btn-edit-roteiro[data-id="${CSS.escape(id)}"]`);
    if (!alvo) return;
    const card = alvo.closest('.card-roteiro');
    if (!card) return;

    // Abre o menu recolhível (pendentes ou concluídas) que contém o card
    const menu = card.closest('details');
    if (menu) menu.open = true;

    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.remove('destaque-roteiro');
    void card.offsetWidth; // reinicia a animação
    card.classList.add('destaque-roteiro');
    setTimeout(() => card.classList.remove('destaque-roteiro'), 2500);
  });
})();
