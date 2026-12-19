// Botões flutuantes empilhados à esquerda, botão de atualizar e destaque da seção atual
(function () {
  const $ = id => document.getElementById(id);
  const SECOES = ['calendario-agenda', 'roteiro', 'info', 'documentos', 'participantes',
    'orcamento', 'despesas', 'acertos-divisao', 'mapas', 'checklist'];

  document.head.insertAdjacentHTML('beforeend', `<style>
.fab-container { left: 22px !important; right: auto !important; align-items: flex-start !important; bottom: 22px !important; }
.fab-actions { flex-direction: column !important; align-items: flex-start !important; gap: 10px !important; }
.fab-menu { align-self: flex-start !important; }
.fab-menu a.atual { background: #d6eaf8 !important; color: #1f6391 !important; font-weight: bold; }
.fab-wrap { position: relative; display: inline-flex; }
#fab-badge {
  position: absolute; top: -6px; right: -6px; min-width: 20px; height: 20px; padding: 0 4px;
  border-radius: 10px; background: #ffffff; border: 1px solid #d5dde5; font-size: 12px; line-height: 18px;
  text-align: center; box-shadow: 0 1px 4px rgba(0,0,0,.25); pointer-events: none;
}
#fab-refresh { background: #16a085 !important; }
#fab-refresh:hover { background: #138d75 !important; }
</style>`);

  // Agrupa o ☰ em um wrapper para a etiqueta não ser apagada quando o ícone muda
  const botaoMenu = $('btn-toggle-menu');
  const acoes = document.querySelector('.fab-actions');
  if (!botaoMenu || !acoes) return;

  const wrap = document.createElement('div');
  wrap.className = 'fab-wrap';
  botaoMenu.replaceWith(wrap);
  const badge = document.createElement('span');
  badge.id = 'fab-badge';
  badge.textContent = '•';
  wrap.append(botaoMenu, badge);

  // Botão de atualizar: pede nova versão do site e recarrega
  const atualizar = document.createElement('button');
  atualizar.type = 'button';
  atualizar.id = 'fab-refresh';
  atualizar.className = 'btn-fab';
  atualizar.title = 'Atualizar o site';
  atualizar.textContent = '🔄';
  atualizar.addEventListener('click', () => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration()
        .then(r => r && r.update())
        .catch(() => {})
        .finally(() => location.reload());
    } else {
      location.reload();
    }
  });
  acoes.prepend(atualizar);

  // Símbolo da seção atual (usa o mesmo ícone do menu)
  function emojiDe(id) {
    const link = document.querySelector(`#fab-menu a[href="#${id}"]`);
    return link ? link.textContent.trim().split(' ')[0] : '';
  }

  // Seção atual: a que está logo acima da linha de referência da tela
  function secaoAtual() {
    const limite = window.innerHeight * 0.35;
    let atual = null, melhor = -Infinity;
    SECOES.forEach(id => {
      const el = $(id);
      if (!el) return;
      const topo = el.getBoundingClientRect().top;
      if (topo <= limite && topo > melhor) { melhor = topo; atual = id; }
    });
    return atual;
  }

  function atualizarDestaque() {
    const id = secaoAtual();
    badge.textContent = (id && emojiDe(id)) || '•';
    document.querySelectorAll('#fab-menu a').forEach(a => {
      a.classList.toggle('atual', a.getAttribute('href') === '#' + id);
    });
  }

  window.addEventListener('scroll', atualizarDestaque, { passive: true });
  window.addEventListener('load', () => {
    atualizarDestaque();
    setInterval(atualizarDestaque, 1000);
  });
})();
