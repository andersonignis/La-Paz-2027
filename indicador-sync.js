// Indicador de alterações pendentes dentro do botão 🔄 e cor própria para o botão de voltar ao topo
(function () {
  const $ = id => document.getElementById(id);
  const FILAS = ['lapaz_fila', 'lapaz_fila_roteiro'];

  document.head.insertAdjacentHTML('beforeend', `<style>
#fab-refresh { position: relative; }
#btn-voltar-topo.btn-fab, .btn-fab-topo { background: #e67e22 !important; }
#btn-voltar-topo.btn-fab:hover, .btn-fab-topo:hover { background: #d35400 !important; }
#fab-sync {
  position: absolute; top: -6px; right: -6px; min-width: 20px; height: 20px; padding: 0 5px;
  border-radius: 10px; background: #c0392b; color: #fff; border: 2px solid #ffffff;
  font-size: 11px; font-weight: bold; line-height: 16px; text-align: center;
  box-shadow: 0 1px 4px rgba(0,0,0,.3); pointer-events: none; display: none;
}
#fab-sync.visivel { display: block; }
</style>`);

  // Quantas alterações ainda não chegaram ao servidor (somando as filas)
  function pendentes() {
    return FILAS.reduce((total, chave) => {
      try {
        const f = JSON.parse(localStorage.getItem(chave)) || [];
        return total + (Array.isArray(f) ? f.length : 0);
      } catch (e) { return total; }
    }, 0);
  }

  function atualizar() {
    const botao = $('fab-refresh');
    if (!botao) return;
    let indicador = $('fab-sync');
    if (!indicador) {
      indicador = document.createElement('span');
      indicador.id = 'fab-sync';
      botao.append(indicador);
    }
    const n = pendentes();
    indicador.textContent = n > 99 ? '99+' : String(n);
    indicador.classList.toggle('visivel', n > 0);
    botao.title = n > 0 ? `${n} alteração(ões) aguardando envio` : 'Atualizar o site';
  }

  window.addEventListener('load', () => {
    atualizar();
    setInterval(atualizar, 1500);
  });
  window.addEventListener('storage', atualizar);
})();
