// Cópia rápida: copia linha a linha (telefone, endereço, link) ou o tópico inteiro
const $ = id => document.getElementById(id);

document.head.insertAdjacentHTML('beforeend', `<style>
#copia-painel { margin:0 0 16px; background:#fff; border:1px solid #e2e8f0; border-left:4px solid #e67e22; border-radius:8px; padding:12px 14px; }
#copia-painel h3 { margin:0 0 8px; font-size:1rem; color:#4a5568; }
#copia-painel .topico { padding:10px 0; border-bottom:1px solid #eee; }
#copia-painel .topico:last-child { border-bottom:none; }
#copia-painel .cabeca { display:flex; align-items:center; justify-content:space-between; gap:8px; font-weight:bold; font-size:0.95rem; margin-bottom:6px; }
#copia-painel .linha { display:flex; align-items:center; gap:6px; padding:4px 0; }
#copia-painel .texto { flex:1; text-align:left; background:#f7f9fb; border:1px dashed #cbd5e0; border-radius:6px; padding:7px 10px; font:inherit; font-size:0.9rem; color:#2c3e50; overflow-wrap:anywhere; cursor:pointer; }
#copia-painel .texto:active { background:#e8f8f0; }
#copia-painel .acao { flex-shrink:0; padding:6px 9px; border-radius:12px; font-size:0.8rem; text-decoration:none; color:#fff; background:#3498db; }
#copia-painel .tudo { background:#e67e22; color:#fff; padding:6px 10px; border-radius:12px; font-size:0.8rem; white-space:nowrap; }
#copia-painel .ok { background:#27ae60 !important; }
#copia-painel .vazio { font-size:0.85rem; color:#7f8c8d; }
</style>`);

const painel = document.createElement('div');
painel.id = 'copia-painel';
painel.innerHTML = `<h3>📋 Cópia rápida</h3><div id="copia-lista"><p class="vazio">Carregando...</p></div>`;
$('info').querySelector('h2').insertAdjacentElement('afterend', painel);

let topicos = {};

async function copiar(texto, elemento) {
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
  elemento.classList.add('ok');
  const antigo = elemento.textContent;
  elemento.textContent = '✓ Copiado';
  setTimeout(() => { elemento.textContent = antigo; elemento.classList.remove('ok'); }, 1200);
}

const ehTelefone = s => /\+?\d[\d\s().-]{7,}\d/.test(s);
const ehLink = s => /https?:\/\/\S+/.test(s);
const numeroTel = s => ((s.match(/\+?\d[\d\s().-]{7,}\d/) || [''])[0]).replace(/[^\d+]/g, '');

function renderizar() {
  const lista = $('copia-lista');
  lista.replaceChildren();
  const itens = Object.values(topicos).filter(t => t && t.titulo && t.texto);
  if (!itens.length) {
    lista.append(Object.assign(document.createElement('p'), { className: 'vazio', textContent: 'Cadastre tópicos em Informações Rápidas para copiar aqui.' }));
    return;
  }

  itens.forEach(t => {
    const bloco = document.createElement('div');
    bloco.className = 'topico';

    const cabeca = document.createElement('div');
    cabeca.className = 'cabeca';
    cabeca.append(Object.assign(document.createElement('span'), { textContent: `${t.emoji || '📌'} ${t.titulo}` }));
    const tudo = document.createElement('button');
    tudo.type = 'button';
    tudo.className = 'tudo';
    tudo.textContent = '📋 Tudo';
    tudo.addEventListener('click', () => copiar(`${t.titulo}\n${t.texto}`, tudo));
    cabeca.append(tudo);
    bloco.append(cabeca);

    t.texto.split('\n').map(l => l.trim()).filter(Boolean).forEach(linha => {
      const item = document.createElement('div');
      item.className = 'linha';

      const trecho = document.createElement('button');
      trecho.type = 'button';
      trecho.className = 'texto';
      trecho.textContent = linha;
      trecho.title = 'Toque para copiar só este trecho';
      trecho.addEventListener('click', () => copiar(linha, trecho));
      item.append(trecho);

      if (ehTelefone(linha)) {
        const ligar = document.createElement('a');
        ligar.className = 'acao';
        ligar.href = 'tel:' + numeroTel(linha);
        ligar.textContent = '📞 Ligar';
        item.append(ligar);
      }
      if (ehLink(linha)) {
        const url = linha.match(/https?:\/\/\S+/)[0];
        const abrir = document.createElement('a');
        abrir.className = 'acao';
        abrir.href = url;
        abrir.target = '_blank';
        abrir.rel = 'noopener noreferrer';
        abrir.textContent = '🔗 Abrir';
        item.append(abrir);
      }
      bloco.append(item);
    });

    lista.append(bloco);
  });
}

try { topicos = JSON.parse(localStorage.getItem('lapaz_informacoes')) || {}; } catch (e) {}
renderizar();

const base = 'https://www.gstatic.com/firebasejs/10.8.1/';
const [{ getApp }, { getDatabase, ref, onValue }] = await Promise.all(
  ['firebase-app.js', 'firebase-database.js'].map(f => import(base + f)));

onValue(ref(getDatabase(getApp()), 'informacoes'), s => {
  topicos = s.val() || {};
  renderizar();
});
