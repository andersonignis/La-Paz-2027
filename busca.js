// Busca no Roteiro e nos Documentos: filtra os cartões enquanto você digita
const normalizar = t => (t || '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // ignora acentos

document.head.insertAdjacentHTML('beforeend', `<style>
.busca-box { display:flex; gap:8px; align-items:center; margin:12px 0; }
.busca-box input { flex:1; padding:9px 12px; border:1px solid #ccc; border-radius:20px; font:inherit; }
.busca-box .contador { font-size:0.8rem; color:#7f8c8d; white-space:nowrap; }
.busca-box button { padding:6px 10px; background:#95a5a6; border-radius:14px; font-size:0.8rem; }
</style>`);

function criarBusca(idSecao, placeholder) {
  const secao = document.getElementById(idSecao);
  if (!secao) return null;
  const titulo = secao.querySelector('h2');
  const caixa = document.createElement('div');
  caixa.className = 'busca-box no-print';
  caixa.innerHTML = `
    <input type="search" placeholder="🔎 ${placeholder}" aria-label="Buscar">
    <span class="contador"></span>
    <button type="button">Limpar</button>`;
  titulo.insertAdjacentElement('afterend', caixa);
  return caixa;
}

// Roteiro: procura nos cartões de atividades (pendentes e concluídas)
function filtrarRoteiro(termo) {
  const cartoes = document.querySelectorAll('#roteiro .card-roteiro');
  let achados = 0;
  cartoes.forEach(c => {
    const combina = !termo || normalizar(c.textContent).includes(termo);
    c.style.display = combina ? '' : 'none';
    if (combina) achados++;
  });
  return { achados, total: cartoes.length };
}

// Documentos: procura nos cartões de arquivos
function filtrarDocumentos(termo) {
  const linhas = document.querySelectorAll('#doc-lista .linha');
  let achados = 0;
  linhas.forEach(l => {
    const combina = !termo || normalizar(l.textContent).includes(termo);
    l.style.display = combina ? '' : 'none';
    if (combina) achados++;
  });
  return { achados, total: linhas.length };
}

function configurar(idSecao, placeholder, filtrar, seletorListas) {
  const caixa = criarBusca(idSecao, placeholder);
  if (!caixa) return;
  const input = caixa.querySelector('input');
  const contador = caixa.querySelector('.contador');
  const limpar = caixa.querySelector('button');

  const aplicar = () => {
    const termo = normalizar(input.value.trim());
    const r = filtrar(termo);
    contador.textContent = termo ? `${r.achados} de ${r.total}` : '';
    // Abre as listas recolhíveis para os resultados ficarem visíveis
    if (termo) document.querySelectorAll(seletorListas).forEach(d => d.open = true);
  };

  input.addEventListener('input', aplicar);
  limpar.addEventListener('click', () => { input.value = ''; aplicar(); input.focus(); });

  // Os cartões são redesenhados quando o banco atualiza: refaz o filtro
  const alvo = document.getElementById(idSecao);
  new MutationObserver(() => { if (input.value) aplicar(); })
    .observe(alvo, { childList: true, subtree: true });
}

configurar('roteiro', 'Buscar atividade (ex: Hotel, Ônibus)', filtrarRoteiro,
  '#details-pendentes, #details-concluidos');
configurar('documentos', 'Buscar documento (ex: Boleto, Ingresso)', filtrarDocumentos,
  '#documentos details');
