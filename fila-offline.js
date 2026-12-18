// Checklist offline: marcar quem fez, concluir, editar e excluir; envia ao voltar o sinal
(function () {
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';
  const FILA = 'lapaz_fila';
  const CORES = { Anderson: '#27ae60', Vera: '#e67e22', Felipe: '#3498db', Gabriel: '#c0392b' };
  const EXTRAS = ['#8e44ad', '#16a085', '#f1c40f', '#34495e', '#e84393', '#2ecc71', '#6c5ce7', '#00b894'];

  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const S = (k, v) => { try { localStorage.setItem('lapaz_' + k, JSON.stringify(v)); } catch (e) {} };
  const fila = () => { try { return JSON.parse(localStorage.getItem(FILA)) || []; } catch (e) { return []; } };
  const salvarFila = f => { try { localStorage.setItem(FILA, JSON.stringify(f)); } catch (e) {} };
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

  // Atualiza o que o aparelho mostra, para a tela ficar certa ao recarregar sem internet
  function aplicarLocal(op) {
    if (op.tipo === 'marca') {
      const mp = L('checklistPessoa') || {};
      mp[op.id] = mp[op.id] || {};
      if (op.valor) mp[op.id][op.nome] = true; else delete mp[op.id][op.nome];
      S('checklistPessoa', mp);
    } else if (op.tipo === 'concluido') {
      const c = L('checklist') || {};
      if (c[op.id]) { c[op.id].concluido = op.valor; S('checklist', c); }
    } else if (op.tipo === 'edit') {
      const c = L('checklist') || {};
      if (c[op.id]) { c[op.id] = { ...c[op.id], ...op.dados }; S('checklist', c); }
    } else if (op.tipo === 'del') {
      const c = L('checklist') || {};
      delete c[op.id];
      S('checklist', c);
      const mp = L('checklistPessoa') || {};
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

  // Editar: preenche o formulário do checklist com o item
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

  // Excluir: remove ações pendentes do item e registra a exclusão
  function excluirOffline(id) {
    salvarFila(fila().filter(o => o.id !== id));
    enfileirar({ tipo: 'del', id });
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

  // Desenha as bolinhas, os botões e move os itens concluídos (só quando offline)
  function redesenhar() {
    if (navigator.onLine) return;
    const lista = nomes();
    const mp = L('checklistPessoa') || {};
    const c = L('checklist') || {};
    const pend = $('lista-checklist');
    const conc = $('lista-checklist-concluidos');
    if (!pend || !conc) return;
    const todos = [...pend.querySelectorAll('.checklist-item'), ...conc.querySelectorAll('.checklist-item')];
    todos.forEach(item => {
      const t = item.querySelector('.titulo-checklist');
      if (!t) return;
      const id = idPorDesc(t.textContent);
      if (!id) return;
      const feitos = mp[id] || {};
      const estaConcluido = !!(c[id] && c[id].concluido);
      item.classList.toggle('checked', estaConcluido);
      if (estaConcluido && item.parentElement !== conc) conc.append(item);
      if (!estaConcluido && item.parentElement !== pend) pend.append(item);

      item.querySelectorAll('.dots-pessoa, .botoes-check-off').forEach(d => d.remove());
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
    } else if (alvo.classList.contains('btn-del-check-off')) {
      const item = (L('checklist') || {})[alvo.dataset.id];
      if (!item || !confirm(`Excluir "${item.desc || 'este item'}"?`)) return;
      excluirOffline(alvo.dataset.id);
      redesenhar();
    }
  }, true);

  // Envio do formulário do checklist, só sem internet
  window.addEventListener('submit', e => {
    if (navigator.onLine || !e.target || e.target.id !== 'form-checklist') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const editando = $('edit-id-checklist').value;
    if (!editando) {
      alert('Adicionar itens ao checklist sem internet ainda não está disponível. Adicione quando o sinal voltar.');
      return;
    }
    const dados = {
      desc: $('desc-checklist').value.trim(),
      detalhe: $('detalhe-checklist').value.trim()
    };
    if (!dados.desc) return;
    enfileirar({ tipo: 'edit', id: editando, dados });
    limparFormulario();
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
        if (op.tipo === 'marca') {
          const r = db.ref(database, `checklistPessoa/${op.id}/${op.nome}`);
          if (op.valor) await db.set(r, true); else await db.remove(r);
        } else if (op.tipo === 'concluido') {
          await db.update(db.ref(database, `checklist/${op.id}`), { concluido: op.valor });
        } else if (op.tipo === 'edit') {
          await db.update(db.ref(database, `checklist/${op.id}`), op.dados);
        } else if (op.tipo === 'del') {
          await db.remove(db.ref(database, `checklist/${op.id}`));
          await db.remove(db.ref(database, `checklistPessoa/${op.id}`));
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

  // Redesenha depois que o site (ou a cópia offline) desenha o checklist
  const depois = () => setTimeout(redesenhar, 300);
  window.addEventListener('load', () => { depois(); setInterval(depois, 2000); });
})();
