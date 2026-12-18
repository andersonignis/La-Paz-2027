// Checklist por pessoa: cada participante marca o que já fez, sem confundir com os outros
const $ = id => document.getElementById(id);

document.head.insertAdjacentHTML('beforeend', `<style>
#checklist-pessoa { margin-top:24px; background:#fff; border:1px solid #e2e8f0; border-left:4px solid #8e44ad; border-radius:8px; padding:12px 14px; }
#checklist-pessoa summary { font-weight:bold; cursor:pointer; color:#4a5568; font-size:1.05rem; }
#checklist-pessoa .item { padding:10px 0; border-bottom:1px solid #eee; }
#checklist-pessoa .item:last-child { border-bottom:none; }
#checklist-pessoa .titulo { font-size:0.95rem; margin-bottom:6px; }
#checklist-pessoa .falta { font-size:0.8rem; color:#c0392b; margin-left:6px; }
#checklist-pessoa .chips { display:flex; flex-wrap:wrap; gap:6px; }
#checklist-pessoa .chip { border:1px solid #bdc3c7; background:#ecf0f1; color:#555; border-radius:20px; padding:5px 12px; font:inherit; font-size:0.85rem; cursor:pointer; }
#checklist-pessoa .chip.feito { background:#27ae60; border-color:#27ae60; color:#fff; font-weight:bold; }
@media (prefers-color-scheme: dark) {
  #checklist-pessoa { background:#2a3744; border-color:#36485a; }
  #checklist-pessoa summary { color:#e4e9ee; }
  #checklist-pessoa .titulo { color:#e4e9ee; }
  #checklist-pessoa .item { border-color:#36485a; }
  #checklist-pessoa .chip { background:#33445a; border-color:#41566b; color:#e4e9ee; }
}
</style>`);

const painel = document.createElement('details');
painel.id = 'checklist-pessoa';
painel.open = true;
painel.innerHTML = `
  <summary>👥 Quem já fez cada item</summary>
  <p style="font-size:0.85rem;color:#7f8c8d;margin:8px 0;">Toque no nome para marcar só para essa pessoa. Ninguém marca por outra.</p>
  <div id="checklist-pessoa-lista"><p>Carregando...</p></div>`;
$('checklist').appendChild(painel);

let itens = {}, participantes = {}, feitos = {};
let gravar = null;
const semConexao = () => alert('Sem conexão com o banco de dados. Tente novamente com internet.');

function renderizar() {
  const lista = $('checklist-pessoa-lista');
  lista.replaceChildren();
  const nomes = Object.values(participantes).map(p => (p.nome || '').trim()).filter(Boolean);
  const pendentes = Object.entries(itens)
    .map(([id, v]) => ({ id, ...v }))
    .filter(i => !i.concluido);

  if (!nomes.length) {
    lista.append(Object.assign(document.createElement('p'), { textContent: 'Adicione os participantes para acompanhar o checklist por pessoa.' }));
    return;
  }
  if (!pendentes.length) {
    lista.append(Object.assign(document.createElement('p'), { textContent: '🎉 Nenhum item pendente.' }));
    return;
  }

  pendentes.forEach(item => {
    const quem = feitos[item.id] || {};
    const faltam = nomes.filter(n => !quem[n]);

    const bloco = document.createElement('div');
    bloco.className = 'item';
    const titulo = document.createElement('div');
    titulo.className = 'titulo';
    titulo.textContent = item.desc || '';
    if (faltam.length) {
      const falta = document.createElement('span');
      falta.className = 'falta';
      falta.textContent = `faltam: ${faltam.join(', ')}`;
      titulo.append(falta);
    } else {
      const ok = document.createElement('span');
      ok.className = 'falta';
      ok.style.color = '#27ae60';
      ok.textContent = 'todos fizeram ✓';
      titulo.append(ok);
    }

    const chips = document.createElement('div');
    chips.className = 'chips';
    nomes.forEach(nome => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (quem[nome] ? ' feito' : '');
      b.textContent = (quem[nome] ? '✓ ' : '') + nome;
      b.addEventListener('click', () => alternar(item.id, nome, !quem[nome]));
      chips.append(b);
    });

    bloco.append(titulo, chips);
    lista.append(bloco);
  });
}

function alternar(idItem, nome, feito) {
  if (gravar) gravar(idItem, nome, feito);
  else semConexao();
}

try { feitos = JSON.parse(localStorage.getItem('lapaz_checklist_pessoa')) || {}; } catch (e) {}
renderizar();

const base = 'https://www.gstatic.com/firebasejs/10.8.1/';
const [{ getApp }, { getDatabase, ref, onValue, set, remove }, { getAuth }] = await Promise.all(
  ['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(base + f)));

const db = getDatabase(getApp());
const auth = getAuth(getApp());

gravar = (idItem, nome, feito) => {
  if (!auth.currentUser) return alert('⚠️ Entre com uma conta Google autorizada para marcar.');
  const caminho = `checklistPessoa/${idItem}/${nome}`;
  const envio = feito ? set(ref(db, caminho), true) : remove(ref(db, caminho));
  envio.catch(e => alert('Não foi possível salvar: ' + e.message));
};

onValue(ref(db, 'checklist'), s => { itens = s.val() || {}; renderizar(); });
onValue(ref(db, 'participantes'), s => { participantes = s.val() || {}; renderizar(); });
onValue(ref(db, 'checklistPessoa'), s => {
  feitos = s.val() || {};
  try { localStorage.setItem('lapaz_checklist_pessoa', JSON.stringify(feitos)); } catch (e) {}
  renderizar();
});
