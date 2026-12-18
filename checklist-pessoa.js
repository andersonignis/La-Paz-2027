// Checklist por pessoa: bolinhas coloridas em cada item e janela de "quem concluiu"
const $ = id => document.getElementById(id);

const CORES = { Anderson: '#27ae60', Vera: '#e67e22', Felipe: '#3498db', Gabriel: '#c0392b' };
const PALETA = ['#8e44ad', '#16a085', '#d35400', '#2c3e50'];

document.head.insertAdjacentHTML('beforeend', `<style>
.dots-pessoa { display:inline-flex; gap:5px; margin-left:8px; vertical-align:middle; flex-wrap:wrap; }
.dots-pessoa .dot { width:24px; height:24px; border-radius:50%; border:2px solid; background:transparent;
  font:bold 11px/20px system-ui, sans-serif; text-align:center; cursor:pointer; padding:0; }
.dots-pessoa .dot.feito { color:#fff; }
#modal-checklist { position:fixed; inset:0; background:rgba(0,0,0,.55); display:flex; align-items:center; justify-content:center; z-index:10000; padding:16px; }
#modal-checklist .caixa { background:#fff; color:#2c3e50; max-width:380px; width:100%; border-radius:12px; padding:18px; box-shadow:0 10px 30px rgba(0,0,0,.35); }
#modal-checklist h3 { margin:0 0 6px; font-size:1.1rem; }
#modal-checklist .item { font-size:0.9rem; color:#555; margin-bottom:12px; }
#modal-checklist label { display:flex; align-items:center; gap:10px; padding:8px 4px; font-size:1rem; border-bottom:1px solid #eee; }
#modal-checklist label input { transform:scale(1.4); }
#modal-checklist .bolinha { width:14px; height:14px; border-radius:50%; display:inline-block; }
#modal-checklist .botoes { display:flex; gap:8px; justify-content:flex-end; margin-top:14px; }
#modal-checklist button { padding:9px 14px; border-radius:8px; font:inherit; font-weight:bold; border:none; cursor:pointer; }
#modal-checklist .cancelar { background:#95a5a6; color:#fff; }
#modal-checklist .salvar { background:#27ae60; color:#fff; }
</style>`);

let itens = {}, participantes = {}, marcas = {};

const nomes = () => Object.values(participantes).map(p => (p.nome || '').trim()).filter(Boolean);
const corDe = (nome, i) => CORES[nome] || PALETA[i % PALETA.length];

function autorizado() {
  if (!auth.currentUser) {
    alert('⚠️ Entre com uma conta Google autorizada para marcar.');
    return false;
  }
  return true;
}

// Desenha as bolinhas ao lado de cada item (pendentes e concluídos)
function decorar() {
  document.querySelectorAll('.chk-item-checklist').forEach(chk => {
    const id = chk.dataset.id;
    const item = chk.closest('.checklist-item');
    if (!item) return;
    item.querySelectorAll('.dots-pessoa').forEach(d => d.remove());
    const titulo = item.querySelector('.titulo-checklist');
    if (!titulo) return;

    const grupo = document.createElement('span');
    grupo.className = 'dots-pessoa';
    const feitos = marcas[id] || {};
    nomes().forEach((nome, i) => {
      const cor = corDe(nome, i);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dot ' + (feitos[nome] ? 'feito' : 'falta');
      b.dataset.id = id;
      b.dataset.nome = nome;
      b.title = feitos[nome] ? `${nome}: já fez (toque para desfazer)` : `${nome}: ainda não fez`;
      b.textContent = nome.charAt(0).toUpperCase();
      b.style.borderColor = cor;
      if (feitos[nome]) b.style.background = cor;
      else b.style.color = cor;
      grupo.append(b);
    });
    titulo.insertAdjacentElement('afterend', grupo);
  });
}

// Mantém "concluído" coerente: só fica concluído quando todos fizeram
function sincronizar(id) {
  const it = itens[id];
  const lista = nomes();
  if (!it || !lista.length) return;
  const feitos = marcas[id] || {};
  const todos = lista.every(n => feitos[n]);
  if (!!it.concluido !== todos) {
    update(ref(db, 'checklist/' + id), { concluido: todos })
      .catch(e => alert('Não foi possível salvar: ' + e.message));
  }
}

function alternarMarca(id, nome, feito) {
  if (!autorizado()) return;
  marcas[id] = { ...(marcas[id] || {}), [nome]: feito };
  const caminho = `checklistPessoa/${id}/${nome}`;
  const envio = feito ? set(ref(db, caminho), true) : remove(ref(db, caminho));
  envio.then(() => sincronizar(id))
    .catch(e => alert('Não foi possível salvar: ' + e.message));
  decorar();
}

function limparMarcas(id) {
  const feitos = marcas[id] || {};
  const removidos = Object.keys(feitos).map(n => remove(ref(db, `checklistPessoa/${id}/${n}`)));
  marcas[id] = {};
  Promise.all([...removidos, update(ref(db, 'checklist/' + id), { concluido: false })])
    .catch(e => alert('Não foi possível salvar: ' + e.message));
  decorar();
}

function abrirModal(id) {
  const antigo = $('modal-checklist');
  if (antigo) antigo.remove();
  const it = itens[id];
  const lista = nomes();
  if (!it || !lista.length) return;
  const feitos = marcas[id] || {};

  const modal = document.createElement('div');
  modal.id = 'modal-checklist';
  const caixa = document.createElement('div');
  caixa.className = 'caixa';

  const h3 = document.createElement('h3');
  h3.textContent = '✅ Quem concluiu?';
  const p = document.createElement('div');
  p.className = 'item';
  p.textContent = it.desc || '';
  caixa.append(h3, p);

  const checks = {};
  const todosLabel = document.createElement('label');
  const todosCb = document.createElement('input');
  todosCb.type = 'checkbox';
  todosLabel.append(todosCb, document.createTextNode(' Todos'));
  caixa.append(todosLabel);

  lista.forEach((nome, i) => {
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!feitos[nome];
    checks[nome] = cb;
    const bolinha = document.createElement('span');
    bolinha.className = 'bolinha';
    bolinha.style.background = corDe(nome, i);
    label.append(cb, bolinha, document.createTextNode(' ' + nome));
    caixa.append(label);
  });

  const atualizarTodos = () => { todosCb.checked = lista.every(n => checks[n].checked); };
  atualizarTodos();
  todosCb.addEventListener('change', () => {
    lista.forEach(n => checks[n].checked = todosCb.checked);
  });
  lista.forEach(n => checks[n].addEventListener('change', atualizarTodos));

  const botoes = document.createElement('div');
  botoes.className = 'botoes';
  const cancelar = document.createElement('button');
  cancelar.type = 'button';
  cancelar.className = 'cancelar';
  cancelar.textContent = 'Cancelar';
  cancelar.addEventListener('click', () => modal.remove());
  const salvar = document.createElement('button');
  salvar.type = 'button';
  salvar.className = 'salvar';
  salvar.textContent = 'Salvar';
  salvar.addEventListener('click', () => {
    if (!autorizado()) return;
    const novo = {};
    const writes = [];
    lista.forEach(nome => {
      const quer = checks[nome].checked;
      const tem = !!feitos[nome];
      if (quer) novo[nome] = true;
      if (quer && !tem) writes.push(set(ref(db, `checklistPessoa/${id}/${nome}`), true));
      if (!quer && tem) writes.push(remove(ref(db, `checklistPessoa/${id}/${nome}`)));
    });
    marcas[id] = novo;
    modal.remove();
    Promise.all(writes)
      .then(() => sincronizar(id))
      .catch(e => alert('Não foi possível salvar: ' + e.message));
    decorar();
  });
  botoes.append(cancelar, salvar);
  caixa.append(botoes);

  modal.append(caixa);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.body.append(modal);
}

// Interceptar o quadradinho do item: em vez de concluir direto, pergunta quem concluiu
document.addEventListener('click', e => {
  const chk = e.target.closest('.chk-item-checklist');
  if (!chk) return;
  e.preventDefault();
  e.stopPropagation();
  const id = chk.dataset.id;
  if (chk.checked) {
    if (autorizado()) abrirModal(id);
  } else {
    if (!autorizado()) return;
    if (confirm('Desmarcar este item para todos e devolvê-lo para pendentes?')) limparMarcas(id);
  }
}, true);

// Tocar numa bolinha marca ou desmarca só aquela pessoa
document.addEventListener('click', e => {
  const dot = e.target.closest('.dots-pessoa .dot');
  if (!dot) return;
  e.preventDefault();
  e.stopPropagation();
  const { id, nome } = dot.dataset;
  alternarMarca(id, nome, !(marcas[id] || {})[nome]);
}, true);

const base = 'https://www.gstatic.com/firebasejs/10.8.1/';
const [{ getApp }, { getDatabase, ref, onValue, set, remove, update }, { getAuth }] = await Promise.all(
  ['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(base + f)));

const db = getDatabase(getApp());
const auth = getAuth(getApp());

const depois = () => setTimeout(decorar, 0); // desenha depois que o código principal atualiza a lista

onValue(ref(db, 'checklist'), s => { itens = s.val() || {}; depois(); });
onValue(ref(db, 'participantes'), s => { participantes = s.val() || {}; depois(); });
onValue(ref(db, 'checklistPessoa'), s => { marcas = s.val() || {}; depois(); });
