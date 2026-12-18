// Quando não há internet, preenche as seções que ficaram vazias usando as cópias salvas no aparelho
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const pendente = el => el && /Carregando|Nenhum/i.test(el.textContent);
  const dataBR = iso => (iso ? iso.split('-').reverse().join('/') : '');
  const nomesDe = part => Object.values(part || {}).map(p => (p.nome || '').trim()).filter(Boolean);
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  const CORES = { Anderson: '#27ae60', Vera: '#e67e22', Felipe: '#3498db', Gabriel: '#c0392b' };
  const EXTRAS = ['#8e44ad', '#16a085', '#f1c40f', '#34495e', '#e84393', '#2ecc71', '#6c5ce7', '#00b894'];
  const corDe = (nome, nomes) => {
    if (CORES[nome]) return CORES[nome];
    const extras = nomes.filter(n => !CORES[n]);
    const i = extras.indexOf(nome);
    return i >= 0 ? EXTRAS[i % EXTRAS.length] : '#95a5a6';
  };

  function cambio() {
    const c = L('cambio') || {};
    return { bs: parseFloat(c.bs) || 0.85, usd: parseFloat(c.usd) || 5.5 };
  }
  const conv = (v, m, c) => {
    const n = parseFloat(v) || 0;
    return m === 'Bs' ? n * c.bs : m === 'US$' ? n * c.usd : n;
  };
  const celula = (texto, estilo) => {
    const td = document.createElement('td');
    if (estilo) td.style.cssText = estilo;
    td.textContent = texto;
    return td;
  };
  const ordenarPorHora = (a, b) => new Date(`${a.data}T${a.hora}`) - new Date(`${b.data}T${b.hora}`);

  function participantes() {
    const el = $('lista-participantes');
    if (!pendente(el)) return;
    const nomes = nomesDe(L('participantes'));
    if (!nomes.length) return;
    el.replaceChildren();
    nomes.forEach(n => {
      const b = document.createElement('div');
      b.className = 'badge-participante';
      b.textContent = n;
      b.style.background = corDe(n, nomes);
      el.append(b);
    });
  }

  // Agenda: marca os dias com atividades e mostra a linha do tempo do dia selecionado
  function agenda() {
    const r = L('roteiro');
    if (!r) return;
    const atividades = Object.entries(r).map(([id, v]) => ({ id, ...v }));
    const dias = new Set(atividades.map(a => a.data));

    const grid = $('grid-calendario');
    const lab = $('label-mes-ano');
    if (grid && lab) {
      const [nomeMes, ano] = lab.textContent.trim().split(' ');
      const mes = MESES.indexOf(nomeMes);
      if (mes >= 0) {
        grid.querySelectorAll('.cal-day:not(.empty)').forEach(el => {
          const iso = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(el.textContent.trim()).padStart(2, '0')}`;
          if (dias.has(iso)) el.classList.add('has-events');
        });
      }
    }

    const corpo = $('corpo-agenda-dia');
    const titulo = $('titulo-dia-selecionado');
    if (!corpo || !titulo) return;
    if (!/Dia totalmente livre/.test(corpo.textContent)) return; // o site já mostra as atividades
    const m = titulo.textContent.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (!m) return;
    const iso = `${m[3]}-${m[2]}-${m[1]}`;
    const doDia = atividades.filter(a => a.data === iso).sort(ordenarPorHora);
    if (!doDia.length) return;

    corpo.replaceChildren();
    doDia.forEach(a => {
      const item = document.createElement('div');
      item.className = 'timeline-item timeline-ocupado';
      const info = document.createElement('div');
      info.style.flex = '1';
      const hora = document.createElement('strong');
      hora.textContent = `⏰ ${a.hora || ''}${a.horaFim ? ' às ' + a.horaFim : ''}`;
      info.append(hora, document.createTextNode(' - ' + (a.desc || '')));
      item.append(info);
      corpo.append(item);
    });
  }

  function roteiro() {
    const pend = $('lista-roteiro');
    if (!pendente(pend)) return;
    const r = L('roteiro');
    if (!r) return;
    const conc = $('lista-roteiro-concluidas');
    const atividades = Object.entries(r).map(([id, v]) => ({ id, ...v })).sort(ordenarPorHora);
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
      desc.textContent = a.desc || '';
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
      card.append(info);
      if (a.concluido) { conc.append(card); qc++; } else { pend.append(card); qp++; }
    });
    if ($('summary-pendentes')) $('summary-pendentes').textContent = `📌 Próximas Atividades (${qp})`;
    if ($('summary-concluidos')) $('summary-concluidos').textContent = `✅ Atividades Concluídas (${qc})`;
  }

  function orcamento() {
    const tb = $('tabela-orcamento');
    if (!pendente(tb)) return;
    const o = L('orcamento');
    if (!o) return;
    const c = cambio();
    const n = nomesDe(L('participantes')).length || 1;
    tb.replaceChildren();
    let total = 0, porPessoa = 0;
    Object.values(o).forEach(d => {
      const brl = conv(d.valor, d.moeda, c);
      const individual = d.tipo === 'Individual';
      const membros = d.dividido && d.dividido !== 'Todos do grupo'
        ? d.dividido.split(',').filter(s => s.trim()).length || 1 : n;
      const parte = individual ? brl : brl / membros;
      total += individual ? brl * n : brl;
      porPessoa += parte;
      const tr = document.createElement('tr');
      const td1 = document.createElement('td');
      const s = document.createElement('strong');
      s.textContent = d.desc || '';
      const sm = document.createElement('small');
      sm.textContent = `📅 ${dataBR(d.data)} | ⏰ ${d.hora || ''}`;
      td1.append(s, document.createElement('br'), sm);
      tr.append(td1,
        celula(`${d.moeda || ''} ${(parseFloat(d.valor) || 0).toFixed(2)}`),
        celula(`R$ ${brl.toFixed(2)}`, 'background-color:#dff9f3;'),
        celula(`R$ ${parte.toFixed(2)}`, 'background-color:#d5f5e3;color:#1e8449;'),
        celula(d.tipo || 'Dividido'),
        celula(d.dividido || 'Todos do grupo'),
        celula(''));
      tb.append(tr);
    });
    if ($('total-orcamento')) $('total-orcamento').innerText = total.toFixed(2);
    if ($('total-orcamento-por-pessoa')) $('total-orcamento-por-pessoa').innerText = porPessoa.toFixed(2);
    if ($('ref-orcamento')) $('ref-orcamento').innerText = total.toFixed(2);
  }

  function despesas() {
    const tb = $('tabela-despesas');
    if (!pendente(tb)) return;
    const d = L('despesas');
    if (!d) return;
    const c = cambio();
    tb.replaceChildren();
    let total = 0;
    Object.values(d).forEach(x => {
      const brl = conv(x.valor, x.moeda, c);
      total += brl;
      const tr = document.createElement('tr');
      const td1 = document.createElement('td');
      const s = document.createElement('strong');
      s.textContent = x.desc || '';
      const sm = document.createElement('small');
      sm.textContent = `📅 ${dataBR(x.data)} | ⏰ ${x.hora || ''}`;
      td1.append(s, document.createElement('br'), sm);
      tr.append(td1,
        celula(`${x.moeda || ''} ${(parseFloat(x.valor) || 0).toFixed(2)}`),
        celula(`R$ ${brl.toFixed(2)}`, 'background-color:#fdebd0;'),
        celula(x.pagador || ''),
        celula(x.dividido || ''),
        celula(''));
      tb.append(tr);
    });
    if ($('total-despesa')) $('total-despesa').innerText = total.toFixed(2);
  }

  function balanco() {
    const tb = $('tabela-balanco-individual');
    if (!pendente(tb)) return;
    if (typeof window.calcularBalançoESplitwise !== 'function') return;
    const c = cambio();
    window.calcularBalançoESplitwise(L('participantes'), L('orcamento'), L('despesas'), c.bs, c.usd);
  }

  function checklist() {
    const pend = $('lista-checklist');
    if (!pendente(pend)) return;
    const itens = L('checklist');
    if (!itens) return;
    const conc = $('lista-checklist-concluidos');
    const arr = Object.values(itens).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
    pend.replaceChildren();
    conc.replaceChildren();
    let qp = 0, qc = 0;
    arr.forEach(it => {
      const div = document.createElement('div');
      div.className = 'checklist-item' + (it.concluido ? ' checked' : '');
      const txt = document.createElement('div');
      txt.style.flex = '1';
      const t = document.createElement('span');
      t.className = 'titulo-checklist';
      t.style.cssText = 'font-size:1.05rem;font-weight:500;';
      t.textContent = it.desc || '';
      txt.append(t);
      if (it.detalhe) {
        txt.append(document.createElement('br'));
        const dt = document.createElement('small');
        dt.className = 'checklist-detalhe';
        dt.textContent = '📝 ' + it.detalhe;
        txt.append(dt);
      }
      div.append(txt);
      if (it.concluido) { conc.append(div); qc++; } else { pend.append(div); qp++; }
    });
    if ($('summary-checklist-pendentes')) $('summary-checklist-pendentes').textContent = `📌 Itens Pendentes (${qp})`;
    if ($('summary-checklist-concluidos')) $('summary-checklist-concluidos').textContent = `✅ Itens Concluídos (${qc})`;
  }

  function preencherTudo() {
    [participantes, roteiro, agenda, orcamento, despesas, balanco, checklist].forEach(fn => {
      try { fn(); } catch (e) { console.warn('Offline:', e); }
    });
  }

  // Quando o usuário troca de mês ou de dia, o site redesenha a agenda: refazemos depois
  document.addEventListener('click', e => {
    if (e.target.closest('#grid-calendario, #btn-mes-ant, #btn-mes-prox')) {
      setTimeout(() => { try { agenda(); } catch (err) { console.warn('Agenda:', err); } }, 60);
    }
  }, true);

    window.addEventListener('load', () => {
    let vezes = 0;
    const t = setInterval(() => {
      preencherTudo();
      if (++vezes >= 30) clearInterval(t);
    }, 1000);
  });
})();
