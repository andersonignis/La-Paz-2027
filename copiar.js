// Botão para compartilhar o roteiro (próximas atividades) em texto
function montarTextoRoteiro() {
  const cartoes = document.querySelectorAll('#lista-roteiro .card-roteiro');
  const porDia = new Map();

  cartoes.forEach(c => {
    const cabecalho = (c.querySelector('strong')?.textContent || '')
      .replace(/\s+/g, ' ').trim();            // "📅 13/03/2027 | ⏰ 05:00 às 05:30"
    const [dataParte, horaParte] = cabecalho.split('|').map(s => s.trim());
    const data = dataParte.replace(/^📅\s*/, '');
    const hora = (horaParte || '').replace(/^⏰\s*/, '');
    const desc = (c.querySelector('.titulo-atividade')?.textContent || '').trim();
    const link = c.querySelector('a.btn-link-roteiro')?.href || '';

    if (!porDia.has(data)) porDia.set(data, []);
    porDia.get(data).push({ hora, desc, link });
  });

  if (!porDia.size) return '';

  const partes = ['🇧🇴 *La Paz, vamos subir!* — Roteiro', ''];
  porDia.forEach((itens, data) => {
    partes.push(`📅 *${data}*`);
    itens.forEach(i => {
      partes.push(`⏰ ${i.hora} — ${i.desc}`);
      if (i.link) partes.push(`🔗 ${i.link}`);
    });
    partes.push('');
  });
  return partes.join('\n').trim();
}

async function compartilharRoteiro() {
  const texto = montarTextoRoteiro();
  if (!texto) return alert('Não há atividades pendentes para enviar.');

  // Celular: abre o menu de compartilhar (WhatsApp aparece nele)
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Roteiro La Paz 2027', text: texto });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return; // usuário cancelou
    }
  }

  // Alternativa: copia o texto para colar no WhatsApp
  try {
    await navigator.clipboard.writeText(texto);
    alert('Roteiro copiado! Agora é só colar no WhatsApp do grupo.');
  } catch (e) {
    const area = document.createElement('textarea');
    area.value = texto;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
    alert('Roteiro copiado! Agora é só colar no WhatsApp do grupo.');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const cabecalho = document.querySelector('#roteiro h2 .no-print');
  if (!cabecalho) return;

  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'btn-export';
  botao.textContent = '💬 WhatsApp';
  botao.title = 'Enviar o roteiro pelo WhatsApp';
  botao.addEventListener('click', compartilharRoteiro);
  cabecalho.prepend(botao);
});
