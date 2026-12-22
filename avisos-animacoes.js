// Avisos coloridos (verde, vermelho, laranja) que somem sozinhos, no lugar dos alertas comuns.
// Também adiciona animações sutis a cards e botões, respeitando "reduzir movimento".
(function () {
  document.head.insertAdjacentHTML('beforeend', `<style>
#toast-area {
  position: fixed; top: 12px; left: 50%; transform: translateX(-50%);
  width: min(92vw, 420px); z-index: 99999; display: flex; flex-direction: column; gap: 8px;
  pointer-events: none;
}
.toast {
  pointer-events: auto; color: #fff; font-weight: 600; font-size: 0.95rem; line-height: 1.35;
  padding: 12px 16px; border-radius: 12px; box-shadow: 0 6px 18px rgba(0,0,0,.25);
  white-space: pre-line; cursor: pointer;
  animation: toast-entrar .38s cubic-bezier(.2,.9,.3,1.2) both;
}
.toast.toast-sair { animation: toast-sair .3s ease-in both; }
.toast.sucesso { background: #27ae60; }
.toast.erro    { background: #c0392b; }
.toast.aviso   { background: #e67e22; }
.toast.info    { background: #2980b9; }

@keyframes toast-entrar {
  from { opacity: 0; transform: translateY(-16px) scale(.96); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes toast-sair {
  to { opacity: 0; transform: translateY(-10px) scale(.96); }
}

/* Animações sutis do site */
.card-roteiro, .checklist-item, .timeline-item, .box-agenda-card, .pessoa, .card-cambio {
  transition: transform .2s ease, box-shadow .2s ease;
}
.card-roteiro:hover, .checklist-item:hover, .timeline-item:hover, .pessoa:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0,0,0,.12);
}
.cal-day { transition: transform .15s ease, background .2s ease; }
.cal-day:hover { transform: scale(1.06); }
button, .btn-export, .btn-link-roteiro, .btn-drive-action {
  transition: transform .12s ease, filter .2s ease, box-shadow .2s ease;
}
button:active, .btn-export:active, .btn-link-roteiro:active { transform: scale(.95); }
h2 { animation: titulo-entrar .6s ease both; }
@keyframes titulo-entrar {
  from { opacity: 0; transform: translateX(-10px); }
  to   { opacity: 1; transform: translateX(0); }
}

@media (prefers-reduced-motion: reduce) {
  .toast, .toast.toast-sair, h2 { animation: none !important; }
  .card-roteiro, .checklist-item, .timeline-item, .box-agenda-card, .pessoa, .card-cambio,
  .cal-day, button, .btn-export, .btn-link-roteiro, .btn-drive-action { transition: none !important; }
  .card-roteiro:hover, .checklist-item:hover, .timeline-item:hover, .pessoa:hover, .cal-day:hover { transform: none !important; }
}
</style>`);

  const area = document.createElement('div');
  area.id = 'toast-area';
  document.addEventListener('DOMContentLoaded', () => document.body.append(area));
  if (document.body) document.body.append(area);

  // Escolhe a cor conforme o começo ou o conteúdo da mensagem
  function classificar(texto) {
    const t = String(texto);
    if (t.startsWith('✓') || /salvo|registrad|criado|atualizad|enviado|sucesso/i.test(t)) return 'sucesso';
    if (t.includes('⚠️') || /entre com|necessário|sem conexão|sem internet|aguarde/i.test(t)) return 'aviso';
    if (/não foi|não é|erro|falha|negad|não possui|inválid|estourad/i.test(t)) return 'erro';
    return 'info';
  }

  function mostrar(texto, tipo) {
    const classe = tipo || classificar(texto);
    const balao = document.createElement('div');
    balao.className = `toast ${classe}`;
    balao.textContent = String(texto).replace(/^⚠️\s*/, '');
    area.append(balao);

    const duracao = classe === 'erro' || classe === 'aviso' ? 5000 : 3200;
    let fechando = false;
    const fechar = () => {
      if (fechando) return;
      fechando = true;
      balao.classList.add('toast-sair');
      setTimeout(() => balao.remove(), 300);
    };
    balao.addEventListener('click', fechar);
    setTimeout(fechar, duracao);

    // Limita a quantidade de balões na tela
    while (area.children.length > 3) area.firstElementChild.remove();
  }

  // Os alertas do site passam a usar os balões (confirm continua igual)
  window.alert = function (msg) { mostrar(msg); };
  window.toast = mostrar;
})();
