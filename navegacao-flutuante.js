// Botões flutuantes: somem após alguns segundos parados, com alça para reabrir; menu cabe na tela
(function () {
  const $ = id => document.getElementById(id);
  const SECOES = ['calendario-agenda', 'roteiro', 'info', 'documentos', 'participantes',
    'orcamento', 'despesas', 'acertos-divisao', 'mapas', 'checklist'];
  const TEMPO_OCULTAR = 2500; // ms parados até recolher

  document.head.insertAdjacentHTML('beforeend', `<style>
.fab-container { right: 22px !important; left: auto !important; flex-direction: row !important; align-items: flex-end !important; bottom: 22px !important;
  transition: transform .3s ease, opacity .3s ease; }
.fab-container.recolhido { transform: translateX(140%); opacity: 0; pointer-events: none; }
.fab-actions { flex-direction: column !important; align-items: flex-end !important; gap: 10px !important; }
.fab-menu { align-self: flex-end !important; margin-right: 10px !important; max-height: calc(100vh - 60px); min-height: 120px; overflow-y: auto; }
.fab-menu a.atual { background: #d6eaf8 !important; color: #1f6391 !important; font-weight: bold; }
.fab-wrap { position: relative; display: inline-flex; }
#fab-badge {
  position: absolute; top: -6px; right: -6px; min-width: 20px; height: 20px; padding: 0 4px;
  border-radius: 10px; background: #ffffff; border: 1px solid #d5dde5; font-size: 12px; line-height: 18px;
  text-align: center; box-shadow: 0 1px 4px rgba(0,0,0,.25); pointer-events: none;
}
#fab-refresh { background: #16a085 !important; }
#fab-refresh:hover { background: #138d75 !important; }
#fab-alca {
  position: fixed; right: 0; bottom: 110px; width: 16px; height: 56px; z-index: 9998;
  background: rgba(44, 62, 80, 0.55); border-radius: 8px 0 0 8px; cursor: pointer;
  opacity: 0; pointer-events: none; transition: opacity .3s ease;
}
#fab-alca.visivel { opacity: 1; pointer-events: auto; }
#fab-alca::before {
  content: ''; position: absolute; left: 5px; top: 18px; width: 4px; height: 20px;
  border-left: 2px solid #ffffff; border-right: 2px solid #ffffff; opacity: .9;
}
</style>`);

  const botaoMenu = $('btn-toggle-menu');
  const acoes = document.querySelector('.fab-actions');
  const container = document.querySelector('.fab-container');
  if (!botaoMenu || !acoes || !container) return;

  // Agrupa o ☰ em um wrapper para a etiqueta não ser apagada quando o ícone muda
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

  // Alça no canto direito: toque nela para mostrar os botões de novo
  const alca = document.createElement('div');
  alca.id = 'fab-alca';
  alca.title = 'Mostrar botões';
  document.body.append(alca);

  let temporizador = null;
  const menuAberto = () => document.getElementById('fab-menu').classList.contains('active');

  function mostrar() {
    container.classList.remove('recolhido');
    alca.classList.remove('visivel');
    agendarOcultar();
  }

  function ocultar() {
    if (menuAberto()) return agendarOcultar(); // não recolhe com o menu aberto
    container.classList.add('recolhido');
    alca.classList.add('visivel');
  }

  function agendarOcultar() {
    clearTimeout(temporizador);
    temporizador = setTimeout(ocultar, TEMPO_OCULTAR);
  }

  alca.addEventListener('click', mostrar);
  // Rolar, tocar ou usar o teclado mostra os botões e reinicia a contagem
  ['scroll', 'touchstart', 'touchmove'].forEach(ev =>
    window.addEventListener(ev, mostrar, { passive: true }));
  document.addEventListener('click', mostrar, true);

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
    agendarOcultar();
    setInterval(atualizarDestaque, 1000);
  });
})();
