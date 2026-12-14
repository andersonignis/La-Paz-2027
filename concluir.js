// Marcar atividades como feitas, a partir da seção Agenda
const CACHE = 'lapaz_roteiro';
const $ = id => document.getElementById(id);

document.head.insertAdjacentHTML('beforeend', `<style>
#feito-painel { margin-top:20px; background:#fff; border:1px solid #e2e8f0; border-left:4px solid #27ae60; border-radius:8px; padding:12px 14px; }
#feito-painel summary { font-weight:bold; cursor:pointer; color:#4a5568; font-size:1.05rem; }
#feito-painel .dia { font-weight:bold; color:#2c3e50; margin:12px 0 6px; font-size:0.9rem; }
#feito-painel label { display:flex; gap:10px; align-items:flex-start; padding:8px 0; border-bottom:1px solid #eee; font-size:0.95rem; cursor:pointer; }
#feito-painel label.feito span { text-decoration:line-through; color:#95a5a6; }
#feito-painel input { transform:scale(1.4); margin-top:4px; cursor:pointer; }
#feito-painel .resumo { font-size:0.85rem; color:#7f8c8d; }
</style>`);

const painel = document.createElement('details');
painel.id = 'feito-painel';
painel.open = true;
painel.innerHTML = `
  <summary>✅ Feito na viagem</summary>
  <p class="resumo" id="feito-resumo"></p>
  <div id="feito-lista"><p>Carregando...</p></div>`;
$('calendario-agenda').appendChild(painel);

let atividades = {};

function renderizar() {
  const lista = $('feito-lista');
  lista.replaceChildren();
  const itens = Object.entries(atividades)
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => new Date(`${a.data}T${a.hora}`) - new Date(`${b.data}T${b.hora}`));

  const feitas = itens.filter(a => a.concluido).length;
  $('feito-resumo').textContent = itens.length ? `${feitas} de ${itens.length} atividades feitas` : '';

  if (!itens.length) {
    lista.append(Object.assign(document.createElement('p'), { textContent: 'Nenhuma atividade cadastrada.' }));
    return;
  }

  let diaAtual = '';
  itens.forEach(a => {
    const data = a.data.split('-').reverse().join('/');
    if (data !== diaAtual) {
      diaAtual = data;
      lista.append(Object.assign(document.createElement('div'), { className: 'dia', textContent: `📅 ${data}` }));
    }
    const rotulo = document.createElement('label');
    rotulo.className = a.concluido ? 'feito' : '';
    const caixa = document.createElement('input');
    caixa.type = 'checkbox';
    caixa.checked = !!a.concluido;
    caixa.addEventListener('change', () => marcar(a.id, caixa.checked, caixa));
    const texto = document.createElement('span');
    texto.textContent = `⏰ ${a.hora} — ${a.desc}`;
    rotulo.append(caixa, texto);
    lista.append(rotulo);
  });
}

// Grava no banco (só e-mails autorizados); o Roteiro principal atualiza sozinho
let gravar = null;
function marcar(id, feito, caixa) {
  if (!gravar) {
    caixa.checked = !feito;
    return alert('Sem conexão com o banco de dados. Tente novamente com internet.');
  }
  gravar(id, feito, caixa);
}

try { atividades = JSON.parse(localStorage.getItem(CACHE)) || {}; } catch (e) {}
renderizar();

const base = 'https://www.gstatic.com/firebasejs/10.8.1/';
const [{ getApp }, { getDatabase, ref, onValue, update }, { getAuth }] = await Promise.all(
  ['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(base + f)));

const db = getDatabase(getApp());
const auth = getAuth(getApp());

gravar = (id, feito, caixa) => {
  if (!auth.currentUser) {
    caixa.checked = !feito;
    return alert('⚠️ Entre com uma conta Google autorizada para marcar atividades.');
  }
  update(ref(db, 'roteiro/' + id), { concluido: feito })
    .catch(e => {
      caixa.checked = !feito;
      alert('Não foi possível salvar: ' + e.message);
    });
};

onValue(ref(db, 'roteiro'), s => {
  atividades = s.val() || {};
  try { localStorage.setItem(CACHE, JSON.stringify(atividades)); } catch (e) {}
  renderizar();
});
