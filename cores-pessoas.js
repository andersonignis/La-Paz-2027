// Cores por participante em todo o site: fixas para os 4 primeiros, automáticas para os demais
const $ = id => document.getElementById(id);

// Cores fixas (não mudam)
const CORES = { Anderson: '#27ae60', Vera: '#e67e22', Felipe: '#3498db', Gabriel: '#c0392b' };
// Cores para quem for adicionado depois, sem repetir as fixas
const EXTRAS = ['#8e44ad', '#16a085', '#f1c40f', '#34495e', '#e84393', '#2ecc71', '#6c5ce7', '#00b894'];

document.head.insertAdjacentHTML('beforeend', `<style>
.nome-pessoa { background: var(--cor-fundo); border-left: 4px solid var(--cor); border-radius: 6px; padding: 1px 6px; margin: 1px 2px; display: inline-block; }
</style>`);

let participantes = {};

const listaNomes = () => Object.values(participantes).map(p => (p.nome || '').trim()).filter(Boolean);

function corPessoa(nome) {
  if (CORES[nome]) return CORES[nome];
  const extras = listaNomes().filter(n => !CORES[n]);
  const pos = extras.indexOf(nome);
  return pos >= 0 ? EXTRAS[pos % EXTRAS.length] : '#95a5a6';
}
window.corPessoa = corPessoa;

// Etiquetas de participantes: cor sólida
function colorirEtiquetas() {
  document.querySelectorAll('#lista-participantes .badge-participante').forEach(b => {
    const nome = b.textContent.replace('✖', '').trim();
    if (!nome) return;
    b.style.background = corPessoa(nome);
  });
}

// Nomes escritos dentro de uma célula: borda e sombreado na cor da pessoa
function colorirCelula(celula) {
  const alvo = celula.querySelector('strong') || celula;
  const texto = alvo.textContent.trim();
  if (!texto) return;
  const nomes = listaNomes();
  const partes = texto.split(',').map(s => s.trim()).filter(Boolean);
  if (!partes.some(p => nomes.includes(p))) return;

  alvo.replaceChildren();
  partes.forEach((p, i) => {
    if (i > 0) alvo.append(', ');
    if (nomes.includes(p)) {
      const cor = corPessoa(p);
      const span = document.createElement('span');
      span.className = 'nome-pessoa';
      span.style.setProperty('--cor', cor);
      span.style.setProperty('--cor-fundo', cor + '33');
      span.textContent = p;
      alvo.append(span);
    } else {
      alvo.append(p);
    }
  });
}

function colorirTabelas() {
  // Despesas: Quem pagou (col. 4) e Dividido com (col. 5)
  document.querySelectorAll('#tabela-despesas tr').forEach(tr => {
    if (tr.children[3]) colorirCelula(tr.children[3]);
    if (tr.children[4]) colorirCelula(tr.children[4]);
  });
  // Orçamento: Participantes / Divisão (col. 6)
  document.querySelectorAll('#tabela-orcamento tr').forEach(tr => {
    if (tr.children[5]) colorirCelula(tr.children[5]);
  });
  // Balanço por pessoa: nome na primeira coluna
  document.querySelectorAll('#tabela-balanco-individual tr').forEach(tr => {
    if (tr.children[0]) colorirCelula(tr.children[0]);
  });
}

function decorarTudo() {
  colorirEtiquetas();
  colorirTabelas();
}

const base = 'https://www.gstatic.com/firebasejs/10.8.1/';
const [{ getApp }, { getDatabase, ref, onValue }] = await Promise.all(
  ['firebase-app.js', 'firebase-database.js'].map(f => import(base + f)));

const db = getDatabase(getApp());
const depois = () => setTimeout(decorarTudo, 0);

onValue(ref(db, 'participantes'), s => { participantes = s.val() || {}; depois(); });
onValue(ref(db, 'despesas'), () => depois());
onValue(ref(db, 'orcamento'), () => depois());
onValue(ref(db, 'cambio'), () => depois());
