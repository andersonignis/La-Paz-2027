// Checklist offline: adicionar, marcar quem fez, concluir, editar e excluir; envia ao voltar o sinal
(function () {
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';
  const FILA = 'lapaz_fila';
  const MAPA = 'lapaz_mapa_checklist';
  const CORES = { Anderson: '#27ae60', Vera: '#e67e22', Felipe: '#3498db', Gabriel: '#c0392b' };
  const EXTRAS = ['#8e44ad', '#16a085', '#f1c40f', '#34495e', '#e84393', '#2ecc71', '#6c5ce7', '#00b894'];

  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const S = (k, v) => { try { localStorage.setItem('lapaz_' + k, JSON.stringify(v)); } catch (e) {} };
  const fila = () => { try { return JSON.parse(localStorage.getItem(FILA)) || []; } catch (e) { return []; } };
  const salvarFila = f => { try { localStorage.setItem(FILA, JSON.stringify(f)); } catch (e) {} };
  const mapa = () => { try { return JSON.parse(localStorage.getItem(MAPA)) || {}; } catch (e) { return {}; } };
  const ehTmp = id => String(id).startsWith('tmp_');
  const nomes = () => Object.values(L('participantes') || {}).map(p => (p.nome || '').trim()).filter(Boolean);
  const corDe = (nome, lista) => {
    if (CORES[nome]) return CORES[nome];
    const extras = lista.filter(n => !CORES[n]);
    const i = extras.indexOf(nome);
    return i >= 0 ? EXTRAS[i % EXTRAS.length] : '#95a5a6';
  };
  const idPorDesc = desc => {
    const c = L('checklist') || {};
    return Object.keys(c).find(k => (c[k].desc || '').trim() === desc.trim()) || null;
  };

  // Mantém o que o aparelho mostra coerente com a fila
  function aplicarLocal(op) {
    const c = L('checklist') || {};
    const mp = L('checklistPessoa') || {};
    if (op.tipo === 'add') {
      c[op.tempId] = { ...op.dados };
      S('checklist', c);
    } else if (op.tipo === 'marca') {
      mp[op.id] = mp[op.id] || {};
      if (op.valor) mp[op.id][op.nome] = true; else delete mp[op.id][op.nome];
      S('checklistPessoa', mp);
    } else if (op.tipo === 'concluido') {
      if (c[op.id]) { c[op.id].concluido = op.valor; S('checklist', c); }
    } else if (op.tipo === 'edit') {
      if (c[op.id]) { c[op.id] = { ...c[op.id], ...op.dados }; S('checklist', c); }
    } else if (op.tipo === 'del') {
      delete c[op.id];
      S('checklist', c);
      delete mp[op.id];
      S('checklistPessoa', mp);
    }
  }

  function enfileirar(op) {
    const f = fila();
    f.push({ ...op, t: Date.now() });
    salvarFila(f);
    aplicarLocal(op);
  }

  // Se todas as pessoas já fizeram, o item vira concluído (e volta para pendente se alguém desmarcar)
  function avaliarConcluido(id) {
    const lista = nomes();
    const c = L('checklist') || {};
    if (!c[id] || !lista.length) return;
    const mp = (L('checklistPessoa') || {})[id] || {};
    const todos = lista.every(n => mp[n]);
    if (!!c[id].concluido !== todos) enfileirar({ tipo: 'concluido', id, valor: todos });
  }

  function alternarMarca(id, nome, feito) {
    enfileirar({ tipo: 'marca', id, nome, valor: feito });
    avaliarConcluido(id);
    redesenhar();
  }

  function carregarParaEditar(id) {
    const item = (L('checklist') || {})[id];
    if (!item) return;
    $('desc-checklist').value = item.desc || '';
    $('detalhe-checklist').value = item.detalhe || '';
    $('edit-id-checklist').value = id;
    $('btn-salvar-checklist').textContent = 'Atualizar Item';
    $('form-checklist').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function limparFormulario() {
    $('form-checklist').reset();
    $('edit-id-checklist').value = '';
    $('btn-salvar-checklist').textContent = 'Adicionar Item';
  }

  // Editar: se o item ainda aguarda envio, muda o envio pendente; senão cria uma ação de edição
  function editarOffline(id, dados) {
    if (ehTmp(id)) {
      const f = fila();
      const op = f.find(o => o.tipo === 'add' && o.tempId === id);
      if (op) { op.dados = { ...op.dados, ...dados }; salvarFila(f); }
      aplicarLocal({ tipo: 'edit', id, dados });
    } else {
      enfileirar({ tipo: 'edit', id, dados });
    }
  }

  // Excluir: remove ações pendentes do item; se já existe no servidor, registra a exclusão
  function excluirOffline(id) {
    salvarFila(fila().filter(o => o.id !== id && o.tempId !== id));
    if (ehTmp(id)) aplicarLocal({ tipo: 'del', id });
    else enfileirar({ tipo: 'del', id });
  }

  function botoesDe(id) {
    const caixa = document.createElement('span');
    caixa.className = 'botoes-check-off';
    caixa.style.cssText = 'display:inline-flex;gap:6px;margin-top:6px;';
    const mk = (texto, classe, cor) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = classe;
      b.dataset.id = id;
      b.textContent = texto;
      b.style.cssText = 'padding:4px 9px;border:none;border-radius:8px;color:#fff;font-weight:bold;font-size:0.8rem;background:' + cor + ';';
      return b;
    };
    caixa.append(mk('✏️', 'btn-edit-check-off', '#f39c12'), mk('🗑️', 'btn-del-check-off', '#c0392b'));
    return caixa;
  }

  // Monta a lista do checklist a partir da cópia salva (só quando offline e se algo mudou)
  let ultimaAssinatura = null;
  function montarLista() {
    if (navigator.onLine) return;
    const assinatura = ['checklist', 'checklistPessoa', 'participantes'].map(k => localStorage.getItem('lapaz_' + k) || '').join('|');
    if (assinatura === ultimaAssinatura) return;
    const pend = $('lista-checklist');
    const conc = $('lista-checklist-concluidos');
    const c = L('checklist');
    if (!pend || !conc || !c) return;
    ultimaAssinatura = assinatura;

    const arr = Object.entries(c).map(([id, v]) => ({ id, ...v })).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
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
      if (ehTmp(it.id)) {
        const aviso = document.createElement('small');
        aviso.textContent = '  ⏳ aguardando envio';
        aviso.style.color = '#7f8c8d';
        txt.append(aviso);
      }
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
    if (!qp) pend.innerHTML = '<p style="color:#27ae60;font-weight:bold;">🎉 Tudo pronto e verificado no checklist!</p>';
    if (!qc) conc.innerHTML = '<p style="color:#7f8c8d;font-style:italic;">Nenhum item concluído ainda.</p>';
    if ($('summary-checklist-pendentes')) $('summary-checklist-pendentes').textContent = `📌 Itens Pendentes (${qp})`;
    if ($('summary-checklist-concluidos')) $('summary-checklist-concluidos').textContent = `✅ Itens Concluídos (${qc})`;
  }

  // Desenha as bolinhas e os botões em cada item (só quando offline)
  function redesenhar() {
    if (navigator.onLine) return;
    montarLista();
    const lista = nomes();
    const mp = L('checklistPessoa') || {};
    const pend = $('lista-checklist');
    const conc = $('lista-checklist-concluidos');
    if (!pend || !conc) return;
    const todos = [...pend.querySelectorAll('.checklist-item'), ...conc.querySelectorAll('.checklist-item')];
    todos.forEach(item => {
      const t = item.querySelector('.titulo-checklist');
      if (!t) return;
      const id = idPorDesc(t.textContent);
      if (!id) return;
      item.querySelectorAll('.dots-pessoa, .botoes-check-off').forEach(d => d.remove());
      const feitos = mp[id] || {};
      const grupo = document.createElement('span');
      grupo.className = 'dots-pessoa';
      lista.forEach((nome, i) => {
        const cor = corDe(nome, lista);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'dot ' + (feitos[nome] ? 'feito' : 'falta');
        b.dataset.id = id;
        b.dataset.nome = nome;
        b.textContent = nome.charAt(0).toUpperCase();
        b.style.borderColor = cor;
        if (feitos[nome]) b.style.background = cor; else b.style.color = cor;
        grupo.append(b);
      });
      t.insertAdjacentElement('afterend', grupo);
      grupo.insertAdjacentElement('afterend', botoesDe(id));
    });
  }

  // Toques (bolinhas e botões) só são tratados aqui quando não há internet
  window.addEventListener('click', e => {
    if (navigator.onLine) return;
    const alvo = e.target.closest && e.target.closest('.dots-pessoa .dot, .btn-edit-check-off, .btn-del-check-off');
    if (!alvo) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (alvo.classList.contains('dot')) {
      const { id, nome } = alvo.dataset;
      const atual = !!((L('checklistPessoa') || {})[id] || {})[nome];
      alternarMarca(id, nome, !atual);
    } else if (alvo.classList.contains('btn-edit-check-off')) {
      carregarParaEditar(alvo.dataset.id);
      return;
    } else if (alvo.classList.contains('btn-del-check-off')) {
      const item = (L('checklist') || {})[alvo.dataset.id];
      if (!item || !confirm(`Excluir "${item.desc || 'este item'}"?`)) return;
      excluirOffline(alvo.dataset.id);
    }
    ultimaAssinatura = null;
    redesenhar();
  }, true);

  // Envio do formulário do checklist, só sem internet: adicionar ou editar
  window.addEventListener('submit', e => {
    if (navigator.onLine || !e.target || e.target.id !== 'form-checklist') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const dados = {
      desc: $('desc-checklist').value.trim(),
      detalhe: $('detalhe-checklist').value.trim()
    };
    if (!dados.desc) return;
    const editando = $('edit-id-checklist').value;
    if (editando) {
      editarOffline(editando, dados);
    } else {
      const c = L('checklist') || {};
      const ordem = Object.keys(c).length + 1;
      enfileirar({ tipo: 'add', tempId: 'tmp_' + Date.now(), dados: { ...dados, concluido: false, ordem } });
    }
    limparFormulario();
    ultimaAssinatura = null;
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
          const novo = db.push(db.ref(database, 'checklist'), op.dados);
          await novo;
          const m = mapa();
          m[op.tempId] = novo.key;
          try { localStorage.setItem(MAPA, JSON.stringify(m)); } catch (err) {}
        } else {
          const real = mapa()[op.id] || op.id;
          if (ehTmp(real)) break; // o item ainda não foi enviado
          if (op.tipo === 'marca') {
            const r = db.ref(database, `checklistPessoa/${real}/${op.nome}`);
            if (op.valor) await db.set(r, true); else await db.remove(r);
          } else if (op.tipo === 'concluido') {
            await db.update(db.ref(database, `checklist/${real}`), { concluido: op.valor });
          } else if (op.tipo === 'edit') {
            await db.update(db.ref(database, `checklist/${real}`), op.dados);
          } else if (op.tipo === 'del') {
            await db.remove(db.ref(database, `checklist/${real}`));
            await db.remove(db.ref(database, `checklistPessoa/${real}`));
          }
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
    setTimeout(redesenhar, 300);
    setInterval(redesenhar, 2000);
  });
})();
