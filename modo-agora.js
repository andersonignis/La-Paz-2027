// Modo "agora": card no topo com a atividade em andamento ou a próxima, com botão de navegação
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const DURACAO_PADRAO_MIN = 90;

  document.head.insertAdjacentHTML('beforeend', `<style>
#modo-agora { background:#ffffff; border:1px solid #e2e8f0; border-left:6px solid #3498db; border-radius:12px;
  padding:12px 14px; margin:0 0 16px; box-shadow:0 2px 8px rgba(20,40,60,.08); }
#modo-agora.em-andamento { border-left-color:#27ae60; background:#f1faf4; }
#modo-agora .rotulo { font-size:0.75rem; font-weight:bold; text-transform:uppercase; letter-spacing:.5px; color:#7f8c8d; }
#modo-agora .hora { font-size:1.15rem; font-weight:800; color:#2c3e50; margin-top:2px; }
#modo-agora .desc { font-size:1.05rem; color:#2c3e50; margin-top:4px; overflow-wrap:anywhere; }
#modo-agora .end { font-size:0.9rem; color:#4a5568; margin-top:4px; overflow-wrap:anywhere; }
#modo-agora .acoes { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; align-items:center; }
#modo-agora .acoes a, #modo-agora .acoes button {
  padding:8px 12px; border-radius:8px; border:none; font-weight:bold; font-size:0.9rem; text-decoration:none; cursor:pointer; }
#modo-agora .nav { background:#3498db; color:#fff; }
#modo-agora .ver { background:#eef2f6; color:#4a5568; }
#modo-agora .aviso { font-size:0.85rem; color:#7f8c8d; }
@media (prefers-color-scheme: dark) {
  #modo-agora { background:#2a3744; border-color:#36485a; }
  #modo-agora.em-andamento { background:#22372b; }
  #modo-agora .hora, #modo-agora .desc { color:#e4e9ee; }
  #modo-agora .end { color:#c3ceda; }
  #modo-agora .ver { background:#33445a; color:#e4e9ee; }
}
@media (max-width: 600px) {
  #modo-agora { padding:10px 12px; }
  #modo-agora .hora { font-size:1.05rem; }
}
</style>`);

  const card = document.createElement('div');
  card.id = 'modo-agora';
  const container = document.querySelector('.container');
  if (!container) return;
  container.prepend(card);

  // Atividade em andamento (ou a próxima), usando o horário do aparelho
  function escolher() {
    const r = L('roteiro') || {};
    const agora = Date.now();
    const lista = Object.entries(r)
      .map(([chave, v]) => ({ chave, ...v }))
      .filter(a => !a.concluido && a.data && a.hora)
      .map(a => {
        const ini = new Date(`${a.data}T${a.hora}`).getTime();
        let fim = a.horaFim ? new Date(`${a.data}T${a.horaFim}`).getTime() : NaN;
        if (!(fim > ini)) fim = ini + DURACAO_PADRAO_MIN * 60000;
        return { ...a, ini, fim };
      })
      .filter(a => !isNaN(a.ini))
      .sort((a, b) => a.ini - b.ini);

    const emAndamento = lista.find(a => agora >= a.ini && agora < a.fim);
    if (emAndamento) return { a: emAndamento, modo: 'agora' };
    const proxima = lista.find(a => a.ini > agora);
    return proxima ? { a: proxima, modo: 'proxima' } : null;
  }

  function el(tag, texto, classe) {
    const e = document.createElement(tag);
    if (texto) e.textContent = texto;
    if (classe) e.className = classe;
    return e;
  }

  function renderizar() {
    const escolhida = escolher();
    card.replaceChildren();
    if (!escolhida) {
      card.style.display = 'none';
      return;
    }
    card.style.display = '';
    const { a, modo } = escolhida;
    const agora = Date.now();
    card.classList.toggle('em-andamento', modo === 'agora');

    const minutos = Math.max(0, Math.round((a.ini - agora) / 60000));
    const rotulo = modo === 'agora' ? '🕐 Agora' : `⏭️ Próxima · em ${minutos} min`;
    const fimTexto = a.horaFim ? ` às ${a.horaFim}` : '';
    const dataBR = a.data.split('-').reverse().join('/');

    card.append(
      el('div', rotulo, 'rotulo'),
      el('div', `⏰ ${a.hora}${fimTexto} · ${dataBR}`, 'hora'),
      el('div', a.desc || '', 'desc')
    );
    if (a.endereco) card.append(el('div', `📍 ${a.endereco}`, 'end'));

    const acoes = el('div', '', 'acoes');
    if (a.endereco) {
      const nav = el('a', '🧭 Navegar', 'nav');
      nav.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a.endereco);
      nav.target = '_blank';
      nav.rel = 'noopener noreferrer';
      acoes.append(nav);
    } else {
      acoes.append(el('span', 'Adicione o endereço no roteiro para navegar.', 'aviso'));
    }
    const ver = el('button', 'Ver no roteiro', 'ver');
    ver.type = 'button';
    ver.addEventListener('click', () => {
      const alvo = $('roteiro');
      if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    acoes.append(ver);
    card.append(acoes);
  }

  renderizar();
  window.addEventListener('load', () => {
    renderizar();
    setInterval(renderizar, 30000);
  });
})();
