// Toque em uma linha de Informações para copiar só aquele trecho
document.head.insertAdjacentHTML('beforeend', `<style>
#info .conteudo { cursor:pointer; }
#info .conteudo:hover { text-decoration: underline dotted #1abc9c; text-underline-offset: 4px; }
#copia-aviso { position:fixed; left:50%; bottom:90px; transform:translateX(-50%); background:#27ae60; color:#fff;
  padding:8px 14px; border-radius:20px; font-size:0.9rem; box-shadow:0 4px 12px rgba(0,0,0,.25); z-index:9999;
  opacity:0; transition:opacity .2s; pointer-events:none; max-width:90vw; overflow-wrap:anywhere; }
#copia-aviso.on { opacity:1; }
</style>`);

const aviso = document.createElement('div');
aviso.id = 'copia-aviso';
document.body.appendChild(aviso);

let timer = null;
function mostrarAviso(texto) {
  aviso.textContent = '✓ Copiado: ' + texto;
  aviso.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => aviso.classList.remove('on'), 1500);
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch (e) {
    const area = document.createElement('textarea');
    area.value = texto;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
  mostrarAviso(texto);
}

// Descobre em qual posição do texto o toque caiu
function posicaoDoToque(x, y) {
  if (document.caretRangeFromPoint) {
    const r = document.caretRangeFromPoint(x, y);
    return r ? { node: r.startContainer, offset: r.startOffset } : null;
  }
  if (document.caretPositionFromPoint) {
    const p = document.caretPositionFromPoint(x, y);
    return p ? { node: p.offsetNode, offset: p.offset } : null;
  }
  return null;
}

document.getElementById('info-lista').addEventListener('click', e => {
  const conteudo = e.target.closest('.conteudo');
  if (!conteudo) return;

  const pos = posicaoDoToque(e.clientX, e.clientY);
  if (!pos || pos.node.nodeType !== Node.TEXT_NODE || !conteudo.contains(pos.node)) return;

  const texto = pos.node.textContent;
  const inicio = texto.lastIndexOf('\n', Math.max(pos.offset - 1, 0)) + 1;
  let fim = texto.indexOf('\n', pos.offset);
  if (fim < 0) fim = texto.length;

  const linha = texto.slice(inicio, fim).trim();
  if (linha) copiar(linha);
});
