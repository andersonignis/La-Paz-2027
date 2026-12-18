// Roteiro e agenda offline: marcar como feito e adicionar atividades; envia ao voltar o sinal
(function () {
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';
  const FILA = 'lapaz_fila_roteiro';
  const MAPA = 'lapaz_mapa_roteiro';
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const S = (k, v) => { try { localStorage.setItem('lapaz_' + k, JSON.stringify(v)); } catch (e) {} };
  const fila = () => { try { return JSON.parse(localStorage.getItem(FILA)) || []; } catch (e) { return []; } };
  const salvarFila = f => { try { localStorage.setItem(FILA, JSON.stringify(f)); } catch (e) {} };
  const mapa = () => { try { return JSON.parse(localStorage.getItem(MAPA)) || {}; } catch (e) { return {}; } };
  const dataBR = iso => (iso ? iso.split('-').reverse().join('/') : '');
  const ordenar = (a, b) => new Date(`${a.data}T${a.hora}`) - new Date(`${b.data}T${b.hora}`);

  function enfileirar(op) {
    const f = fila();
    f.push({ ...op, t: Date.now() });
    salvarFila(f);
    const r = L('roteiro') || {};
    if (op.tipo === 'add') {
      r[op.tempId] = { ...op.dados, concluido: false };
    } else if (r[op.id]) {
      r[op.id].concluido = op.valor;
    }
    S('roteiro', r);
  }

  // Lista do roteiro offline (só desenha sem internet)
  function renderRoteiro() {
    if (navigator.onLine) return;
    const pend = $('lista-roteiro');
    const conc = $('lista-roteiro-concluidas');
    const r = L('roteiro');
    if (!pend || !conc || !r) return;
    const atividades = Object.entries(r).map(([key, v]) => ({ key, ...v })).sort(ordenar);
    pend.replaceChildren();
    conc.replaceChildren();
    let qp = 0, qc = 0;
    atividades.forEach(a => {
      const card = document.createElement('div');
      card.className = 'card-roteiro' + (a.concluido ? ' concluido' : '');
      const info = document.createElement('div');
      info.style.flex = '1';
      const cab = document.createElement('strong');
      cab.textContent = `📅 ${dataBR(a.data)} | ⏰ ${a.hora || ''}${a.horaFim ? ' às ' + a.horaFim : ''}`;
      const desc = document.createElement('span');
      desc.className = 'titulo-atividade';
      desc.textContent = (a.desc || '') + (a.key.startsWith('tmp_') ? '  ⏳ aguardando envio' : '');
      info.append(cab, document.createElement('br'), desc);
      if (a.link && /^https:\/\//i.test(a.link)) {
        const ln = document.createElement('a');
        ln.href = a.link;
        ln.target = '_blank';
        ln.rel = 'noopener noreferrer';
        ln.className = 'btn-link-roteiro';
        ln.textContent = '🔗 Abrir Link / Reserva';
        info.append(document.createElement('br'), ln);
      }
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'btn-feito-off';
      botao.dataset.key = a.key;
      botao.textContent = a.concluido ? '↺ Desfazer' : '✔ Feito';
      botao.style.cssText = 'margin-top:8px;padding:6px 12px;border:none;border-radius:8px;color:#fff;font-weight:bold;background:' + (a.concluido ? '#95a5a6' : '#27ae60') + ';';
      info.append(document.createElement('br'), botao);
      card.append(info);
      if (a.concluido) { conc.append(card); qc++; } else { pend.append(card); qp++; }
    });
    if ($('summary-pendentes')) $('summary-pendentes').textContent = `📌 Próximas Atividades (${qp})`;
    if ($('summary-concluidos')) $('summary-concluidos').textContent = `✅ Atividades Concluídas (${qc})`;
  }

  // Agenda offline: marca os dias com atividades e lista o dia selecionado
  function renderAgenda() {
    if (navigator.onLine) return;
    const r = L('roteiro');
    if (!r) return;
    const atividades = Object.entries(r).map(([key, v]) => ({ key, ...v }));
    const dias = new Set(atividades.map(a => a.data));

    const grid = $('grid-calendario');
    const lab = $('label-mes-ano');
    if (grid && lab) {
      const [nomeMes, ano] = lab.textContent.trim().split(' ');
      const mes = MESES.indexOf(nomeMes);
      if (mes >= 0) {
        grid.querySelectorAll('.cal-day:not(.empty)').forEach(el => {
          const iso = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(el.textContent.trim()).padStart(2, '0')}`;
          el.classList.toggle('has-events', dias.has(iso));
        });
      }
    }

    const corpo = $('corpo-agenda-dia');
    const titulo = $('titulo-dia-selecionado');
    if (!corpo || !titulo) return;
    const m = titulo.textContent.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (!m) return;
    const iso = `${m[3]}-${m[2]}-${m[1]}`;
    const doDia = atividades.filter(a => a.data === iso).sort(ordenar);
    corpo.replaceChildren();
    if (!doDia.length) {
      const vazio = document.createElement('div');
      vazio.style.cssText = 'background:#fdfefe;border:1px dashed #bdc3c7;padding:12px;border-radius:6px;text-align:center;color:#7f8c8d;';
      vazio.textContent = 'Dia totalmente livre! Nenhum passeio programado ainda.';
      corpo.append(vazio);
      return;
    }
    doDia.forEach(a => {
      const item = document.createElement('div');
      item.className = 'timeline-item timeline-ocupado';
      const info = document.createElement('div');
      info.style.flex = '1';
      const hora = document.createElement('strong');
      hora.textContent = `⏰ ${a.hora || ''}${a.horaFim ? ' às ' + a.horaFim : ''}`;
      info.append(hora, document.createTextNode(' - ' + (a.desc || '') + (a.key.startsWith('tmp_') ? ' ⏳' : '')));
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'btn-feito-off';
      botao.dataset.key = a.key;
      botao.textContent = a.concluido ? '↺' : '✔';
      botao.style.cssText = 'padding:4px 9px;border:none;border-radius:6px;color:#fff;font-weight:bold;background:' + (a.concluido ? '#95a5a6' : '#27ae60') + ';';
      item.append(info, botao);
      corpo.append(item);
    });
  }

  function redesenhar() {
    renderRoteiro();
    renderAgenda();
  }

  // Toques e envio do formulário, só quando não há internet
  window.addEventListener('click', e => {
    if (navigator.onLine) return;
    const botao = e.target.closest && e.target.closest('.btn-feito-off');
    if (!botao) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const key = botao.dataset.key;
    const atual = !!((L('roteiro') || {})[key] || {}).concluido;
    enfileirar({ tipo: 'concluido', id: key, valor: !atual });
    redesenhar();
  }, true);

  window.addEventListener('submit', e => {
    if (navigator.onLine || !e.target || e.target.id !== 'form-roteiro') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if ($('edit-id-roteiro') && $('edit-id-roteiro').value) {
      alert('Editar atividades sem internet ainda não está disponível. Edite quando o sinal voltar.');
      return;
    }
    const dados = {
      data: $('data-roteiro').value,
      hora: $('hora-roteiro').value,
      horaFim: $('hora-fim-roteiro').value.trim(),
      desc: $('desc-roteiro').value.trim(),
      link: $('link-roteiro').value.trim()
    };
    if (!dados.data || !dados.hora || !dados.desc) return;
    enfileirar({ tipo: 'add', tempId: 'tmp_' + Date.now(), dados });
    $('form-roteiro').reset();
    redesenhar();
  }, true);

  // Envio: quando há internet e login, manda a fila para o servidor, em ordem
  let enviando = false;
  async function sincronizar() {
    if (!navigator.onLine || enviando || !fila().length) return;
    enviando = true;
    try {
      const [app, db, au] = await Promise.all(
        ['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(BASE + f)));
      const auth = au.getAuth(app.getApp());
      if (!auth.currentUser) return;
      const database = db.getDatabase(app.getApp());
      while (fila().length) {
        const op = fila()[0];
        if (op.tipo === 'add') {
          const novo = db.push(db.ref(database, 'roteiro'), op.dados);
          await novo;
          const m = mapa();
          m[op.tempId] = novo.key;
          try { localStorage.setItem(MAPA, JSON.stringify(m)); } catch (e) {}
        } else {
          const real = mapa()[op.id] || op.id;
          if (real.startsWith('tmp_')) break; // a atividade ainda não foi enviada
          await db.update(db.ref(database, `roteiro/${real}`), { concluido: op.valor });
        }
        salvarFila(fila().slice(1));
      }
    } catch (e) {
      // Sem conexão ou sem login: mantém a fila e tenta de novo depois
    } finally {
      enviando = false;
    }
  }

  window.addEventListener('online', () => { sincronizar(); });
  setInterval(sincronizar, 10000);

  window.addEventListener('load', () => {
    setTimeout(redesenhar, 2500);
    setInterval(redesenhar, 2000);
  });
  document.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('#grid-calendario, #btn-mes-ant, #btn-mes-prox')) {
      setTimeout(renderAgenda, 60);
    }
  }, true);
})();
