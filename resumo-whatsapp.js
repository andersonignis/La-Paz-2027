// Botão pequeno do WhatsApp no resumo do dia: abre o WhatsApp com o texto do dia pronto
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };

  document.head.insertAdjacentHTML('beforeend', `<style>
#resumo-dia { position: relative; }
#resumo-wa {
  position: absolute; top: 10px; right: 10px; width: 30px; height: 30px; border-radius: 50%;
  border: none; background: #25d366; color: #fff; font-size: 15px; line-height: 30px; text-align: center;
  cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,.2); text-decoration: none; display: flex;
  align-items: center; justify-content: center; padding: 0;
}
#resumo-wa:hover { background: #1ebe5a; }
</style>`);

  // Texto curto do dia: atividades e pendências do checklist por pessoa
  function montarTexto() {
    const hoje = new Date().toLocaleDateString('sv-SE');
    const dataBR = hoje.split('-').reverse().join('/');
    const roteiro = L('roteiro') || {};
    const checklist = L('checklist') || {};
    const marcas = L('checklistPessoa') || {};
    const nomes = Object.values(L('participantes') || {}).map(p => (p.nome || '').trim()).filter(Boolean);

    const doDia = Object.values(roteiro)
      .filter(a => a.data === hoje)
      .sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
    const feitas = doDia.filter(a => a.concluido).length;

    const linhas = [`🇧🇴 *La Paz, vamos subir!* — ${dataBR}`, ''];
    if (!doDia.length) {
      linhas.push('Nenhuma atividade programada para hoje.');
    } else {
      linhas.push(`📅 *Atividades:* ${feitas} de ${doDia.length} feitas`);
      doDia.forEach(a => {
        const marca = a.concluido ? '✅' : '⏰';
        linhas.push(`${marca} ${a.hora || ''}${a.horaFim ? ' às ' + a.horaFim : ''} — ${a.desc || ''}`);
      });
    }

    const pendentes = Object.keys(checklist).filter(id => !checklist[id].concluido);
    if (nomes.length && pendentes.length) {
      linhas.push('', `✅ *Checklist:* ${pendentes.length} itens pendentes`);
      nomes.forEach(n => {
        const qtd = pendentes.filter(id => !(marcas[id] || {})[n]).length;
        linhas.push(`• ${n}: ${qtd}`);
      });
    }
    return linhas.join('\n');
  }

  function garantirBotao() {
    const card = $('resumo-dia');
    if (!card || $('resumo-wa')) return;
    const botao = document.createElement('a');
    botao.id = 'resumo-wa';
    botao.title = 'Enviar o resumo pelo WhatsApp';
    botao.setAttribute('aria-label', 'Enviar o resumo pelo WhatsApp');
    botao.textContent = '💬';
    botao.target = '_blank';
    botao.rel = 'noopener noreferrer';
    card.append(botao);
  }

  // Atualiza o link com o texto mais recente
  function atualizarLink() {
    const botao = $('resumo-wa');
    if (!botao) return;
    botao.href = 'https://wa.me/?text=' + encodeURIComponent(montarTexto());
  }

  function ciclo() {
    garantirBotao();
    atualizarLink();
  }

  window.addEventListener('load', () => {
    ciclo();
    // O card é redesenhado com frequência: recoloca o botão quando necessário
    setInterval(ciclo, 1500);
  });
})();
