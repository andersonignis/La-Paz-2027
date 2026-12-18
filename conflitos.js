// Alerta de conflito de horário ao adicionar ou editar uma atividade do roteiro
const $ = id => document.getElementById(id);
const DURACAO_PADRAO = 90; // minutos, quando a atividade não tem horário de término

document.head.insertAdjacentHTML('beforeend', `<style>
#conflito-modal { position:fixed; inset:0; background:rgba(0,0,0,.55); display:flex; align-items:center; justify-content:center; z-index:10000; padding:16px; }
#conflito-modal .caixa { background:#fff; color:#2c3e50; max-width:420px; width:100%; border-radius:12px; padding:18px; box-shadow:0 10px 30px rgba(0,0,0,.35); border-top:5px solid #e67e22; }
#conflito-modal h3 { margin:0 0 10px; font-size:1.1rem; }
#conflito-modal ul { padding-left:18px; margin:8px 0 14px; font-size:0.95rem; }
#conflito-modal .botoes { display:flex; gap:8px; flex-wrap:wrap; justify-content:flex-end; }
#conflito-modal button { padding:9px 14px; border-radius:8px; font:inherit; font-weight:bold; font-size:0.9rem; color:#fff; border:none; cursor:pointer; }
#conflito-modal .remarcar { background:#3498db; }
#conflito-modal .salvar { background:#e67e22; }
</style>`);

let atividades = {};
let liberado = false;

const minutos = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };

function fimDe(inicio, horaFim) {
  return horaFim && horaFim.includes(':') ? minutos(horaFim) : inicio + DURACAO_PADRAO;
}

function conflitosDe(data, hora, horaFim, idEditando) {
  if (!data || !hora) return [];
  const ini = minutos(hora);
  const fim = fimDe(ini, horaFim);
  return Object.entries(atividades)
    .filter(([id, a]) => id !== idEditando && a && a.data === data && a.hora)
    .filter(([, a]) => {
      const iniB = minutos(a.hora);
      const fimB = fimDe(iniB, a.horaFim);
      return ini < fimB && iniB < fim; // intervalos se cruzam
    })
    .map(([, a]) => a);
}

function mostrarModal(conflitos, onSalvar) {
  const antigo = $('conflito-modal');
  if (antigo) antigo.remove();

  const lista = conflitos.map(a => {
    const fim = a.horaFim ? ` às ${a.horaFim}` : '';
    const div = document.createElement('li');
    div.textContent = `⏰ ${a.hora}${fim} — ${a.desc}`;
    return div.outerHTML;
  }).join('');

  const modal = document.createElement('div');
  modal.id = 'conflito-modal';
  modal.innerHTML = `
    <div class="caixa" role="dialog" aria-modal="true">
      <h3>⚠️ Conflito de horário</h3>
      <p style="margin:0;font-size:0.95rem;">Este horário se sobrepõe a ${conflitos.length > 1 ? 'estas atividades' : 'esta atividade'}:</p>
      <ul>${lista}</ul>
      <div class="botoes">
        <button type="button" class="remarcar">✏️ Remarcar</button>
        <button type="button" class="salvar">Salvar mesmo assim</button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  modal.querySelector('.remarcar').addEventListener('click', () => {
    modal.remove();
    $('hora-roteiro').focus();
    $('form-roteiro').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  modal.querySelector('.salvar').addEventListener('click', () => {
    modal.remove();
    onSalvar();
  });
}

// Captura o envio antes do código principal, para checar o horário primeiro
$('form-roteiro').addEventListener('submit', e => {
  if (liberado) { liberado = false; return; }

  const data = $('data-roteiro').value;
  const hora = $('hora-roteiro').value;
  const horaFim = $('hora-fim-roteiro').value.trim();
  const idEditando = $('edit-id-roteiro').value || null;

  const conflitos = conflitosDe(data, hora, horaFim, idEditando);
  if (!conflitos.length) return;

  e.preventDefault();
  e.stopImmediatePropagation();
  mostrarModal(conflitos, () => {
    liberado = true;
    $('form-roteiro').requestSubmit();
    setTimeout(() => { liberado = false; }, 0);
  });
}, true);

// Lista de atividades vinda do banco, para comparar horários
try { atividades = JSON.parse(localStorage.getItem('lapaz_roteiro')) || {}; } catch (err) {}

const base = 'https://www.gstatic.com/firebasejs/10.8.1/';
const [{ getApp }, { getDatabase, ref, onValue }] = await Promise.all(
  ['firebase-app.js', 'firebase-database.js'].map(f => import(base + f)));

onValue(ref(getDatabase(getApp()), 'roteiro'), s => {
  atividades = s.val() || {};
  try { localStorage.setItem('lapaz_roteiro', JSON.stringify(atividades)); } catch (err) {}
});
