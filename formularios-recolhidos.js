// Esconde os formulários de criação atrás de um botão, para a leitura ficar limpa
const $ = id => document.getElementById(id);

const CONFIG = [
  { form: 'form-roteiro',    rotulo: 'Nova atividade',           gatilhos: '.btn-edit-roteiro, .btn-agenda-edit, .btn-preencher-slot' },
  { form: 'form-despesa',    rotulo: 'Nova despesa',             gatilhos: '.btn-edit-tabela-despesas' },
  { form: 'form-orcamento',  rotulo: 'Novo item do orçamento',   gatilhos: '.btn-edit-tabela-orcamento' },
  { form: 'form-info',       rotulo: 'Novo tópico',              gatilhos: '#info-lista button[data-acao="editar"]' }
];

document.head.insertAdjacentHTML('beforeend', `<style>
.btn-novo-form { display:block; width:100%; margin:10px 0; padding:11px; border-radius:8px; border:2px dashed #27ae60;
  background:#f0fbf4; color:#1e8449; font-weight:bold; font-size:0.95rem; cursor:pointer; }
.btn-novo-form.aberto { background:#27ae60; color:#fff; border-style:solid; }
.btn-novo-form:hover { filter:brightness(0.97); }
</style>`);

function alternar(cfg, forcarAbrir) {
  const form = $(cfg.form);
  const botao = form.previousElementSibling;
  const abrir = forcarAbrir ?? form.style.display === 'none';
  form.style.display = abrir ? 'flex' : 'none';
  botao.classList.toggle('aberto', abrir);
  botao.textContent = abrir ? '− Fechar' : '+ ' + cfg.rotulo;
}

CONFIG.forEach(cfg => {
  const form = $(cfg.form);
  if (!form) return;
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'btn-novo-form no-print';
  botao.textContent = '+ ' + cfg.rotulo;
  botao.addEventListener('click', () => alternar(cfg));
  form.before(botao);
  form.style.display = 'none';
});

// Ao tocar em Editar (ou preencher um horário), o formulário correspondente abre sozinho
document.addEventListener('click', e => {
  CONFIG.forEach(cfg => {
    if (e.target.closest(cfg.gatilhos)) alternar(cfg, true);
  });
}, true);
