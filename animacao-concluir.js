// Animação sutil ao concluir: pulso no quadradinho e brilho verde no card, só quando acontece na hora
(function () {
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };

  document.head.insertAdjacentHTML('beforeend', `<style>
@media (prefers-reduced-motion: no-preference) {
  @keyframes concluir-pulso {
    0% { transform: scale(1); }
    40% { transform: scale(1.25); }
    100% { transform: scale(1); }
  }
  @keyframes concluir-brilho {
    0% { box-shadow: 0 0 0 3px rgba(39, 174, 96, .55); }
    100% { box-shadow: 0 0 0 3px rgba(39, 174, 96, 0); }
  }
  .concluir-pulso { animation: concluir-pulso .45s ease-out; }
  .concluir-brilho { animation: concluir-brilho 1.2s ease-out; border-radius: 8px; }
}
</style>`);

  // Estado anterior: id -> concluído? (para perceber só as mudanças)
  let anteriores = null;

  function estadoAtual() {
    const estado = {};
    const check = L('checklist') || {};
    const rot = L('roteiro') || {};
    Object.keys(check).forEach(id => { estado['check:' + id] = { concluido: !!check[id].concluido, desc: check[id].desc || '' }; });
    Object.keys(rot).forEach(id => { estado['rot:' + id] = { concluido: !!rot[id].concluido, desc: rot[id].desc || '' }; });
    return estado;
  }

  // Encontra o elemento na tela pelo texto da atividade
  function elementosDe(tipo, desc) {
    const texto = (desc || '').trim();
    if (!texto) return [];
    if (tipo === 'check') {
      return Array.from(document.querySelectorAll('.checklist-item')).filter(i => {
        const t = i.querySelector('.titulo-checklist');
        return t && t.textContent.trim() === texto;
      });
    }
    return Array.from(document.querySelectorAll('.card-roteiro')).filter(c => {
      const t = c.querySelector('.titulo-atividade');
      return t && t.textContent.replace('⏳ aguardando envio', '').trim().startsWith(texto);
    });
  }

  function animar(tipo, desc) {
    // Tenta algumas vezes, porque a lista é redesenhada logo após a mudança
    let tentativas = 0;
    const tentar = () => {
      const itens = elementosDe(tipo, desc);
      if (!itens.length && tentativas++ < 5) return setTimeout(tentar, 200);
      itens.forEach(item => {
        item.classList.remove('concluir-brilho');
        void item.offsetWidth; // reinicia a animação
        item.classList.add('concluir-brilho');
        setTimeout(() => item.classList.remove('concluir-brilho'), 1300);
        const botao = item.querySelector('.chk-item-checklist, .chk-concluir-roteiro, .btn-feito-off');
        if (botao) {
          botao.classList.remove('concluir-pulso');
          void botao.offsetWidth;
          botao.classList.add('concluir-pulso');
          setTimeout(() => botao.classList.remove('concluir-pulso'), 500);
        }
      });
    };
    tentar();
  }

  function verificar() {
    const atual = estadoAtual();
    if (anteriores === null) { anteriores = atual; return; }
    Object.keys(atual).forEach(chave => {
      const antes = anteriores[chave];
      const agora = atual[chave];
      if (agora.concluido && (!antes || !antes.concluido)) {
        const tipo = chave.startsWith('check:') ? 'check' : 'rot';
        animar(tipo, agora.desc);
      }
    });
    anteriores = atual;
  }

  window.addEventListener('load', () => {
    setTimeout(() => {
      anteriores = estadoAtual();
      setInterval(verificar, 800);
    }, 2500);
  });
})();
