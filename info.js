// Seção "Informações Rápidas": adicionar, editar, excluir e reordenar tópicos
const CACHE = 'lapaz_informacoes';
const EMOJIS = ['💰', '🚨', '🚡', '🚐', '🚕', '🚌', '🏥', '🏨', '📶', '🍽️', '🌡️', '📌'];

document.head.insertAdjacentHTML('beforeend', `<style>
#info .emojis { width:100%; display:flex; flex-wrap:wrap; gap:4px; }
#info .emojis button { background:#fff; border:1px solid #ccc; font-size:1.2rem; padding:4px 8px; }
#info-emoji { flex:0 0 70px !important; min-width:70px !important; text-align:center; font-size:1.2rem; }
#info-texto { width:100%; padding:8px; border:1px solid #ccc; border-radius:4px; font:inherit; resize:vertical; }
#info details { background:#fff; border:1px solid #e2e8f0; border-left:4px solid #1abc9c; border-radius:6px; padding:12px; flex:1; min-width:0; }
#info .linha { display:flex; gap:8px; align-items:flex-start; margin-bottom:8px; }
#info .setas { display:flex; flex-direction:column; gap:3px; min-width:40px; }
#info .conteudo { white-space:pre-line; overflow-wrap:anywhere; line-height:1.6; margin:10px 0; }
#info .acoes { display:flex; gap:6px; }
@media print { #info details summary { display:list-item !important; } }
</style>`);

document.getElementById('documentos').insertAdjacentHTML('beforebegin', `
<section id="info">
  <h2>ℹ️ Informações Rápidas</h2>
  <form id="form-info" class="form-group no-print">
    <div class="emojis">${EMOJIS.map(e => `<button type="button">${e}</button>`).join('')}</div>
    <input type="text" id="info-emoji" placeholder="📌" maxlength="8" aria-label="Emoji">
    <input type="text" id="info-titulo" placeholder="Título (ex: Valores de transporte)" required>
    <textarea id="info-texto" rows="4" placeholder="Uma informação por linha" required></textarea>
    <button type="submit" id="info-salvar">Adicionar tópico</button>
    <button type="button" id="info-cancelar" class="btn-order" hidden>Cancelar edição</button>
  </form>
  <div id="info-lista"></div>
</section>
<hr style="border:0; height:1px; background:#ddd; margin:30px 0;">`);

document.querySelector('nav a[href="#documentos"]').insertAdjacentHTML('beforebegin', '<a href="#info">Informações</a>');
document.querySelector('#fab-menu a[href="#documentos"]').insertAdjacentHTML('beforebegin', '<a href="#info">ℹ️ Informações</a>');
document.querySelector('#fab-menu a[href="#info"]').addEventListener('click', () =>
  document.getElementById('btn-toggle-menu').click());

const $ = id => document.getElementById(id);
const form = $('form-info');
const lista = $('info-lista');
const abertos = new Set();
let dados = {};
let editando = null;

const ordenados = () => Object.entries(dados)
  .map(([id, v]) => ({ id, ...v }))
  .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));

function criar(tag, texto, classe) {
  const el = document.createElement(tag);
  if (texto) el.textContent = texto;
  if (classe) el.className = classe;
  return el;
}

function renderizar() {
  const itens = ordenados();
  lista.replaceChildren();
  if (!itens.length) lista.append(criar('p', 'Nenhum tópico ainda. Adicione o primeiro acima.'));
  itens.forEach((item, i) => {
    const card = criar('details');
    card.open = abertos.has(item.id);
    card.addEventListener('toggle', () => card.open ? abertos.add(item.id) : abertos.delete(item.id));
    const acoes = criar('div', '', 'acoes no-print');
    const setas = criar('div', '', 'setas no-print');
    const botao = (texto, acao, classe, desativado, destino = acoes) => {
      const b = criar('button', texto, classe);
      b.type = 'button';
      b.dataset.acao = acao;
      b.dataset.id = item.id;
      b.hidden = !!desativado;
      destino.append(b);
    };
    botao('⬆️', 'subir', 'btn-order', i === 0, setas);
    botao('⬇️', 'descer', 'btn-order', i === itens.length - 1, setas);
    botao('✏️ Editar', 'editar', 'btn-edit');
    botao('Excluir', 'excluir', 'btn-delete');
    card.append(criar('summary', `${item.emoji || '📌'} ${item.titulo}`), criar('div', item.texto, 'conteudo'), acoes);
    const linha = criar('div', '', 'linha');
    linha.append(setas, card);
    lista.append(linha);
  });
}

function limpar() {
  editando = null;
  form.reset();
  $('info-salvar').textContent = 'Adicionar tópico';
  $('info-cancelar').hidden = true;
}

form.querySelector('.emojis').addEventListener('click', e => {
  if (e.target.tagName === 'BUTTON') $('info-emoji').value = e.target.textContent;
});
$('info-cancelar').addEventListener('click', limpar);

// Mostra a cópia salva no aparelho antes de conectar (funciona sem internet)
try { dados = JSON.parse(localStorage.getItem(CACHE)) || {}; } catch (e) {}
renderizar();

let gravar = null;
const semConexao = () => alert('Sem conexão com o banco de dados. Tente novamente com internet.');
form.addEventListener('submit', e => { e.preventDefault(); gravar ? gravar.salvar() : semConexao(); });
lista.addEventListener('click', e => {
  const b = e.target.closest('button[data-acao]');
  if (b) gravar ? gravar.acao(b.dataset.acao, b.dataset.id) : semConexao();
});

const base = 'https://www.gstatic.com/firebasejs/10.8.1/';
const [{ getApp }, { getDatabase, ref, push, onValue, remove, update }, { getAuth }] = await Promise.all(
  ['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(base + f)));

const app = getApp();
const db = getDatabase(app);
const auth = getAuth(app);
const raiz = ref(db, 'informacoes');

const autorizado = () => {
  if (!auth.currentUser) alert('⚠️ Entre com uma conta Google autorizada para editar.');
  return !!auth.currentUser;
};
const falhou = erro => alert('Não foi possível salvar: ' + erro.message);

gravar = {
  salvar() {
    if (!autorizado()) return;
    const item = {
      emoji: $('info-emoji').value.trim() || '📌',
      titulo: $('info-titulo').value.trim(),
      texto: $('info-texto').value.trim()
    };
    const envio = editando
      ? update(ref(db, 'informacoes/' + editando), item)
      : push(raiz, { ...item, ordem: Date.now() });
    envio.then(limpar, falhou);
  },
  acao(acao, id) {
    if (!autorizado()) return;
    if (acao === 'editar') {
      editando = id;
      $('info-emoji').value = dados[id].emoji || '';
      $('info-titulo').value = dados[id].titulo;
      $('info-texto').value = dados[id].texto;
      $('info-salvar').textContent = 'Salvar alterações';
      $('info-cancelar').hidden = false;
      form.scrollIntoView({ behavior: 'smooth' });
    } else if (acao === 'excluir') {
      if (confirm('Excluir este tópico?')) {
        remove(ref(db, 'informacoes/' + id)).then(() => { if (editando === id) limpar(); }, falhou);
      }
    } else {
      const ids = ordenados().map(i => i.id);
      const de = ids.indexOf(id);
      const para = de + (acao === 'subir' ? -1 : 1);
      if (para < 0 || para >= ids.length) return;
      [ids[de], ids[para]] = [ids[para], ids[de]];
      const mudancas = {};
      ids.forEach((chave, i) => mudancas[chave + '/ordem'] = i);
      update(raiz, mudancas).catch(falhou);
    }
  }
};

onValue(raiz, foto => {
  dados = foto.val() || {};
  try { localStorage.setItem(CACHE, JSON.stringify(dados)); } catch (e) {}
  renderizar();
});
