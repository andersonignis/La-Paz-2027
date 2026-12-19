// Cartões de documentos: ingressos, boletos, passagens e reservas
const CACHE = 'lapaz_documentos';
const TIPOS = { documento: '🪪 Documento', ingresso: '🎟️ Ingresso', boleto: '🧾 Boleto', passagem: '🚌 Passagem', hospedagem: '🏨 Hospedagem', outro: '📄 Outro' };

document.head.insertAdjacentHTML('beforeend', `<style>
#doc-lista .linha { display:flex; gap:8px; align-items:flex-start; margin-bottom:8px; }
#doc-lista .setas { display:flex; flex-direction:column; gap:3px; min-width:40px; }
#doc-lista .cartao { flex:1; min-width:0; background:#fff; border:1px solid #e2e8f0; border-left:4px solid #8e44ad; border-radius:6px; padding:12px; overflow-wrap:anywhere; }
#doc-lista .cartao.pago { border-left-color:#27ae60; }
#doc-lista .cartao.vencido { border-left-color:#c0392b; background:#fdf2f0; }
#doc-lista .acoes { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; align-items:center; }
#doc-lista .acoes .btn-link-roteiro { margin:0; padding:8px 16px; }
</style>`);

document.querySelector('#documentos .box-drive').insertAdjacentHTML('afterend', `
<form id="form-doc" class="form-group no-print">
  <select id="doc-tipo" aria-label="Tipo">${Object.entries(TIPOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
  <input type="text" id="doc-nome" placeholder="Nome (ex: Passagem até Cobija)" required style="flex:2">
  <input type="date" id="doc-data" title="Data de uso ou vencimento (opcional)" aria-label="Data de uso ou vencimento">
  <input type="url" id="doc-link" placeholder="Link do arquivo no Drive (https://...)" required style="flex-basis:100%">
  <button type="submit" id="doc-salvar">Adicionar documento</button>
  <button type="button" id="doc-cancelar" class="btn-order" hidden>Cancelar edição</button>
</form>
<div id="doc-lista"></div>`);

const $ = id => document.getElementById(id);
const form = $('form-doc');
const lista = $('doc-lista');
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
  const hoje = new Date().toLocaleDateString('sv-SE'); // data local AAAA-MM-DD
  lista.replaceChildren();
  if (!itens.length) lista.append(criar('p', 'Nenhum documento ainda. Envie o arquivo ao Drive e cole o link acima.'));
  itens.forEach((item, i) => {
    const boleto = item.tipo === 'boleto';
    const vencido = boleto && !item.pago && item.data && item.data < hoje;
    const linha = criar('div', '', 'linha');
    const setas = criar('div', '', 'setas no-print');
    const cartao = criar('div', '', 'cartao' + (boleto && item.pago ? ' pago' : vencido ? ' vencido' : ''));
    const acoes = criar('div', '', 'acoes');
    const botao = (destino, texto, acao, classe, oculto) => {
      const b = criar('button', texto, classe + ' no-print');
      b.type = 'button';
      b.dataset.acao = acao;
      b.dataset.id = item.id;
      b.hidden = !!oculto;
      destino.append(b);
    };

    cartao.append(criar('strong', `${(TIPOS[item.tipo] || TIPOS.outro).split(' ')[0]} ${item.nome}`));
    const data = item.data ? item.data.split('-').reverse().join('/') : '';
    const situacao = boleto ? (item.pago ? '✅ Pago' : vencido ? '⚠️ Vencido' : 'A pagar') : '';
    const detalhe = [data && `${boleto ? 'Vencimento' : 'Data'}: ${data}`, situacao].filter(Boolean).join(' | ');
    if (detalhe) cartao.append(criar('div', detalhe));

    if (/^https:\/\//i.test(item.link)) {
      const abrir = criar('a', '📂 Abrir', 'btn-link-roteiro');
      abrir.href = item.link;
      abrir.target = '_blank';
      abrir.rel = 'noopener noreferrer';
      acoes.append(abrir);
    }
    if (boleto) botao(acoes, item.pago ? 'Desmarcar pago' : 'Marcar como pago', 'pago', 'btn-order');
    botao(acoes, '✏️ Editar', 'editar', 'btn-edit');
    botao(acoes, 'Excluir', 'excluir', 'btn-delete');
    botao(setas, '⬆️', 'subir', 'btn-order', i === 0);
    botao(setas, '⬇️', 'descer', 'btn-order', i === itens.length - 1);

    cartao.append(acoes);
    linha.append(setas, cartao);
    lista.append(linha);
  });
}

function limpar() {
  editando = null;
  form.reset();
  $('doc-salvar').textContent = 'Adicionar documento';
  $('doc-cancelar').hidden = true;
}
$('doc-cancelar').addEventListener('click', limpar);

// Mostra a cópia salva no aparelho antes de conectar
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
const raiz = ref(db, 'documentos');

const autorizado = () => {
  if (!auth.currentUser) alert('⚠️ Entre com uma conta Google autorizada para editar.');
  return !!auth.currentUser;
};
const falhou = erro => alert('Não foi possível salvar: ' + erro.message);

gravar = {
  salvar() {
    if (!autorizado()) return;
    const item = {
      tipo: $('doc-tipo').value,
      nome: $('doc-nome').value.trim(),
      data: $('doc-data').value,
      link: $('doc-link').value.trim()
    };
    if (!/^https:\/\//i.test(item.link)) return alert('O link precisa começar com https://');
    const envio = editando
      ? update(ref(db, 'documentos/' + editando), item)
      : push(raiz, { ...item, pago: false, ordem: Date.now() });
    envio.then(limpar, falhou);
  },
  acao(acao, id) {
    if (!autorizado()) return;
    const item = dados[id];
    if (acao === 'editar') {
      editando = id;
      $('doc-tipo').value = item.tipo;
      $('doc-nome').value = item.nome;
      $('doc-data').value = item.data || '';
      $('doc-link').value = item.link;
      $('doc-salvar').textContent = 'Salvar alterações';
      $('doc-cancelar').hidden = false;
      form.scrollIntoView({ behavior: 'smooth' });
    } else if (acao === 'pago') {
      update(ref(db, 'documentos/' + id), { pago: !item.pago }).catch(falhou);
    } else if (acao === 'excluir') {
      if (confirm('Excluir este cartão? O arquivo continua no Drive.')) {
        remove(ref(db, 'documentos/' + id)).then(() => { if (editando === id) limpar(); }, falhou);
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
