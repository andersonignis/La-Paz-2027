// Fila offline do checklist: marca quem fez e conclui itens sem internet; envia ao voltar o sinal
(function () {
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';
  const FILA = 'lapaz_fila';
  const CORES = { Anderson: '#27ae60', Vera: '#e67e22', Felipe: '#3498db', Gabriel: '#c0392b' };
  const EXTRAS = ['#8e44ad', '#16a085', '#f1c40f', '#34495e', '#e84393', '#2ecc71', '#6c5ce7', '#00b894'];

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
    } else {
      const c = L('checklist') || {};
      if (c[op.id]) { c[op.id].concluido = op.valor; S('checklist', c); }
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

  // Desenha as bolinhas e move os itens concluídos (só quando offline)
  function redesenhar() {
    if (navigator.onLine) return;
    const lista = nomes();
    const mp = L('checklistPessoa') || {};
    const pend = document.getElementById('lista-checklist');
    const conc = document.getElementById('lista-checklist-concluidos');
    if (!pend || !conc) return;
    const todos = [...pend.querySelectorAll('.checklist-item'), ...conc.querySelectorAll('.checklist-item')];
    todos.forEach(item => {
      const t = item.querySelector('.titulo-checklist');
      if (!t) return;
      const id = idPorDesc(t.textContent);
      if (!id) return;
      const c = L('checklist') || {};
      const feitos = mp[id] || {};
      const estaConcluido = !!(c[id] && c[id].concluido);
      item.classList.toggle('checked', estaConcluido);
      (estaConcluido ? conc : pend).append(item);

      item.querySelectorAll('.dots-pessoa').forEach(d => d.remove());
      if (!lista.length) return;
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
    });
  }

  // Toque na bolinha só é tratado aqui quando não há internet (no online, vale o checklist normal)
  window.addEventListener('click', e => {
    if (navigator.onLine) return;
    const dot = e.target.closest && e.target.closest('.dots-pessoa .dot');
    if (!dot) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { id, nome } = dot.dataset;
    const atual = !!((L('checklistPessoa') || {})[id] || {})[nome];
    alternarMarca(id, nome, !atual);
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
        } else {
          await db.update(db.ref(database, `checklist/${op.id}`), { concluido: op.valor });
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
