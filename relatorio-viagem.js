// Diário e relatório pós-viagem: anotações do diário e relatório que atualiza sempre o mesmo Google Doc
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';
  const CLIENT_ID = '788839954070-0i78adb0m3dh3fn8iqt8rtnd52lu0p8g.apps.googleusercontent.com';
  const SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const EMAILS = ['anderson.ignis@hotmail.com', 'veronicadossantospaiva@gmail.com', 'nobrefl.machado@gmail.com'];
  const CHAVE_QUEM = 'lapaz_quem_autorizado';
  const CHAVE_DOC = 'lapaz_relatorio_doc';
  const fmtR = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmtN = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  document.head.insertAdjacentHTML('beforeend', `<style>
#relatorio-card { display:none; margin-top:14px; background:#f8f9fa; border:1px solid #e2e8f0; border-left:4px solid #2c3e50; border-radius:12px; padding:14px; }
#relatorio-card.visivel { display:block; }
#relatorio-card .titulo { font-weight:800; color:#2c3e50; margin-bottom:4px; }
#relatorio-card .sub { font-size:0.85rem; color:#7f8c8d; margin-bottom:10px; }
#relatorio-card textarea { width:100%; min-height:70px; padding:8px; border:1px solid #ccc; border-radius:8px; font:inherit; box-sizing:border-box; background:#fff; color:#2c3e50; }
#relatorio-card .botoes { display:flex; flex-wrap:wrap; gap:8px; margin-top:8px; }
#relatorio-card button { padding:9px 14px; border:none; border-radius:8px; font-weight:bold; color:#fff; cursor:pointer; font-size:0.9rem; }
#relatorio-card .registrar { background:#16a085; }
#relatorio-card .gerar { background:#2c3e50; }
#relatorio-card .status { font-size:0.85rem; color:#7f8c8d; margin-top:8px; }
#relatorio-card .status a { color:#2980b9; font-weight:bold; }
#relatorio-card .diario { margin-top:12px; font-size:0.88rem; color:#2c3e50; }
#relatorio-card .diario .item { border-bottom:1px dashed #e2e8f0; padding:6px 0; }
#relatorio-card .diario .det { color:#7f8c8d; font-size:0.78rem; }
@media (prefers-color-scheme: dark) {
  #relatorio-card { background:#2a3744; border-color:#36485a; }
  #relatorio-card .titulo, #relatorio-card .diario { color:#e4e9ee; }
  #relatorio-card textarea { background:#1b2530; color:#e4e9ee; border-color:#41566b; }
  #relatorio-card .diario .item { border-color:#41566b; }
}
</style>`);

  // Card logo abaixo do backup (ou no fim do checklist, se o backup não existir)
  const card = document.createElement('div');
  card.id = 'relatorio-card';
  card.innerHTML = `
    <div class="titulo">📝 Diário e relatório da viagem</div>
    <div class="sub">Anote o que não está em outro lugar do site (pesquisas, videochamadas, decisões). O relatório reúne tudo por dia e fica sempre no mesmo Google Doc do seu Drive.</div>
    <textarea id="rv-texto" placeholder="Ex: Pesquisei hospedagens no Airbnb em La Paz. Videochamada com a Vera para decidir os passeios."></textarea>
    <div class="botoes">
      <button type="button" class="registrar" id="rv-registrar">💾 Salvar anotação</button>
      <button type="button" class="gerar" id="rv-gerar">📄 Atualizar relatório no Drive</button>
    </div>
    <div class="status" id="rv-status"></div>
    <div class="diario" id="rv-diario"></div>`;
  const backup = $('backup-card');
  if (backup) backup.insertAdjacentElement('afterend', card);
  else {
    const alvo = $('checklist');
    if (alvo) alvo.append(card);
  }

  const status = msg => { $('rv-status').textContent = msg; };
  const autorizado = email => !!email && EMAILS.includes(email.toLowerCase().trim());
  const mostrar = sim => card.classList.toggle('visivel', !!sim);

  // Escapa texto para o documento
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let diario = [];
  let banco = null, db = null, auth = null;

  function renderDiario() {
    const box = $('rv-diario');
    box.replaceChildren();
    if (!diario.length) return;
    const titulo = document.createElement('div');
    titulo.style.fontWeight = 'bold';
    titulo.textContent = 'Últimas anotações';
    box.append(titulo);
    diario.slice().sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora)).slice(0, 8).forEach(n => {
      const linha = document.createElement('div');
      linha.className = 'item';
      linha.textContent = n.texto;
      const det = document.createElement('div');
      det.className = 'det';
      det.textContent = `${n.data.split('-').reverse().join('/')} ${n.hora || ''} · ${n.autor || ''}`;
      linha.append(det);
      box.append(linha);
    });
  }

  // Salva uma anotação do diário
  $('rv-registrar').addEventListener('click', () => {
    const texto = $('rv-texto').value.trim();
    if (!texto) return status('Escreva a anotação antes de salvar.');
    if (!db || !auth || !auth.currentUser) return status('⚠️ Entre com uma conta autorizada e confira a conexão.');
    const agora = new Date();
    db.push(db.ref(banco, 'diario'), {
      texto,
      data: agora.toLocaleDateString('sv-SE'),
      hora: agora.toTimeString().slice(0, 5),
      autor: auth.currentUser.email || ''
    }).then(() => {
      $('rv-texto').value = '';
      status('✓ Anotação salva.');
    }).catch(e => status('Não foi possível salvar: ' + e.message));
  });

  // Monta o relatório dia a dia em HTML
  function montarRelatorio() {
    const roteiro = Object.values(L('roteiro') || {});
    const despesasObj = L('despesas') || {};
    const cotacoes = L('cotacoes') || {};
    const cambioRaw = L('cambio') || {};
    const cambio = { bs: parseFloat(cambioRaw.bs) || 0.85, usd: parseFloat(cambioRaw.usd) || 5.5 };
    const cambios = Object.values(L('cambios') || {}).filter(r => r.tipo === 'troca');
    const notas = Object.values(L('diario') || {});
    const participantes = Object.values(L('participantes') || {}).map(p => (p.nome || '').trim()).filter(Boolean);

    const conv = (d, id) => {
      const c = d.cotacaoLanc || cotacoes[id] || cambio;
      const n = parseFloat(d.valor) || 0;
      return d.moeda === 'Bs' ? n * c.bs : d.moeda === 'US$' ? n * c.usd : n;
    };

    const datas = new Set();
    roteiro.forEach(a => a.data && datas.add(a.data));
    Object.values(despesasObj).forEach(d => d.data && datas.add(d.data));
    cambios.forEach(r => r.data && datas.add(r.data));
    notas.forEach(n => n.data && datas.add(n.data));
    const ordenadas = Array.from(datas).sort();

    let total = 0;
    const pagoPor = {};
    participantes.forEach(p => { pagoPor[p] = 0; });
    Object.keys(despesasObj).forEach(id => {
      const d = despesasObj[id];
      const brl = conv(d, id);
      total += brl;
      if (pagoPor[d.pagador] !== undefined) pagoPor[d.pagador] += brl;
    });

    const partes = [];
    partes.push(`<html><head><meta charset="utf-8"><title>Relatório da viagem - La Paz 2027</title>
      <style>body{font-family:Arial,sans-serif;color:#2c3e50;line-height:1.5}h1{color:#2c3e50}h2{color:#2980b9;border-bottom:2px solid #ecf0f1;padding-bottom:4px;margin-top:28px}
      ul{margin:4px 0 8px 18px}li{margin:2px 0}.nota{background:#f4f7f6;border-left:3px solid #16a085;padding:6px 10px;margin:6px 0}
      .det{color:#7f8c8d;font-size:12px}</style></head><body>`);
    partes.push('<h1>🇧🇴 La Paz, vamos subir! — Relatório da viagem</h1>');
    partes.push('<p>Documento gerado pelo site e atualizado a cada geração. Edite à vontade.</p>');

    ordenadas.forEach(dia => {
      const dataBR = dia.split('-').reverse().join('/');
      partes.push(`<h2>📅 ${esc(dataBR)}</h2>`);

      const ativs = roteiro.filter(a => a.data === dia).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
      if (ativs.length) {
        partes.push('<p><b>Atividades</b></p><ul>');
        ativs.forEach(a => {
          const marca = a.concluido ? '✅' : '○';
          const fim = a.horaFim ? ' às ' + a.horaFim : '';
          partes.push(`<li>${marca} ${esc(a.hora || '')}${esc(fim)} — ${esc(a.desc || '')}${a.endereco ? ' <span class="det">(' + esc(a.endereco) + ')</span>' : ''}</li>`);
        });
        partes.push('</ul>');
      }

      const gastos = Object.keys(despesasObj).filter(id => despesasObj[id].data === dia);
      if (gastos.length) {
        partes.push('<p><b>Gastos</b></p><ul>');
        gastos.forEach(id => {
          const d = despesasObj[id];
          partes.push(`<li>${esc(d.hora || '')} — ${esc(d.desc || '')}: ${esc(fmtR.format(conv(d, id)))} <span class="det">(pagou: ${esc(d.pagador || '')})</span></li>`);
        });
        partes.push('</ul>');
      }

      const trocasDia = cambios.filter(r => r.data === dia);
      if (trocasDia.length) {
        partes.push('<p><b>Câmbio</b></p><ul>');
        trocasDia.forEach(r => {
          partes.push(`<li>${esc(r.pessoa)}: ${esc(fmtR.format(r.reais))} → ${esc(fmtN.format(r.qtd))} ${esc(r.moeda)}${r.obs ? ' <span class="det">(' + esc(r.obs) + ')</span>' : ''}</li>`);
        });
        partes.push('</ul>');
      }

      notas.filter(n => n.data === dia).sort((a, b) => (a.hora || '').localeCompare(b.hora || '')).forEach(n => {
        partes.push(`<div class="nota">${esc(n.texto)}<div class="det">${esc(n.hora || '')} · ${esc(n.autor || '')}</div></div>`);
      });
    });

    partes.push('<h2>📊 Totais</h2>');
    partes.push(`<p>Total gasto do grupo: <b>${esc(fmtR.format(total))}</b></p><ul>`);
    Object.keys(pagoPor).forEach(p => partes.push(`<li>${esc(p)} pagou: ${esc(fmtR.format(pagoPor[p]))}</li>`));
    partes.push('</ul></body></html>');
    return partes.join('\n');
  }

  // Login do Google (Identity Services), carregado só quando precisar
  function carregarGIS() {
    return new Promise((resolve, reject) => {
      if (window.google && google.accounts && google.accounts.oauth2) return resolve();
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Não foi possível carregar o login do Google.'));
      document.head.append(s);
    });
  }

  function pegarToken() {
    return new Promise((resolve, reject) => {
      const cliente = google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPE,
        callback: r => (r.error ? reject(new Error(r.error)) : resolve(r.access_token))
      });
      cliente.requestAccessToken();
    });
  }

  // Cria o Google Doc (conversão do HTML)
  async function criarDoc(html, token) {
    const meta = { name: 'Relatório da viagem - La Paz 2027', mimeType: 'application/vnd.google-apps.document' };
    const limite = 'lapaz' + Date.now();
    const corpo = new Blob([
      `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`,
      `--${limite}\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n`,
      html,
      `\r\n--${limite}--`
    ]);
    const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': `multipart/related; boundary=${limite}` },
      body: corpo
    });
    if (!r.ok) throw new Error('Falha ao criar o documento (código ' + r.status + ').');
    return r.json();
  }

  // Atualiza o conteúdo do Google Doc que já existe
  async function atualizarDoc(id, html, token) {
    const r = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media&fields=id,webViewLink`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'text/html; charset=UTF-8' },
      body: html
    });
    if (!r.ok) throw new Error('não foi possível atualizar (código ' + r.status + ')');
    return r.json();
  }

  // Compartilha como editor com as outras contas, só na criação
  async function compartilhar(id, token, dono) {
    for (const email of EMAILS) {
      if (email.toLowerCase() === (dono || '').toLowerCase()) continue;
      await fetch(`https://www.googleapis.com/drive/v3/files/${id}/permissions?sendNotificationEmail=false`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'user', role: 'writer', emailAddress: email })
      });
    }
  }

  function linkDoc(doc, mensagem) {
    const a = document.createElement('a');
    a.href = doc.webViewLink;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = 'Abrir o relatório';
    $('rv-status').replaceChildren(mensagem + ' ', a);
  }

  $('rv-gerar').addEventListener('click', async () => {
    if (!navigator.onLine) return status('O relatório precisa de internet para atualizar o documento no Drive.');
    if (!auth || !auth.currentUser) return status('⚠️ Entre com uma conta autorizada.');
    const botao = $('rv-gerar');
    botao.disabled = true;
    try {
      status('Montando o relatório...');
      const html = montarRelatorio();
      await carregarGIS();
      status('Pedindo permissão do Google Drive...');
      const token = await pegarToken();
      const idAtual = localStorage.getItem(CHAVE_DOC);

      if (idAtual) {
        status('Atualizando o relatório...');
        try {
          const doc = await atualizarDoc(idAtual, html, token);
          return linkDoc(doc, '✓ Relatório atualizado.');
        } catch (e) {
          // Se o documento foi apagado do Drive, cria um novo e guarda o novo ID
          status('O documento anterior não está mais disponível. Criando um novo...');
        }
      }

      status('Criando o Google Doc...');
      const novo = await criarDoc(html, token);
      await compartilhar(novo.id, token, auth.currentUser.email);
      localStorage.setItem(CHAVE_DOC, novo.id);
      if (db && banco) db.set(db.ref(banco, 'relatorio/docId'), novo.id).catch(() => {});
      linkDoc(novo, '✓ Relatório criado no seu Drive.');
    } catch (e) {
      status('Não foi possível gerar: ' + e.message);
    } finally {
      botao.disabled = false;
    }
  });

  // Mostra o card só para contas autorizadas
  mostrar(autorizado(localStorage.getItem(CHAVE_QUEM)));

  async function iniciar() {
    if (!navigator.onLine) return;
    try {
      const [app, bd, au] = await Promise.all(['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(BASE + f)));
      db = bd;
      banco = bd.getDatabase(app.getApp());
      auth = au.getAuth(app.getApp());
      au.onAuthStateChanged(auth, user => {
        const ok = !!user && autorizado(user.email);
        if (ok) localStorage.setItem(CHAVE_QUEM, user.email);
        else localStorage.removeItem(CHAVE_QUEM);
        mostrar(ok);
      });
      bd.onValue(bd.ref(banco, 'diario'), s => {
        const v = s.val() || {};
        diario = Object.keys(v).map(id => ({ id, ...v[id] }));
        try { localStorage.setItem('lapaz_diario', JSON.stringify(v)); } catch (e) {}
        renderDiario();
      });
      // O ID do documento é compartilhado entre as contas autorizadas
      bd.onValue(bd.ref(banco, 'relatorio/docId'), s => {
        const id = s.val();
        if (id) localStorage.setItem(CHAVE_DOC, id);
      });
    } catch (e) {
      // Sem conexão: mostra o que foi guardado
    }
  }

  window.addEventListener('load', () => {
    const v = L('diario') || {};
    diario = Object.keys(v).map(id => ({ id, ...v[id] }));
    renderDiario();
    iniciar();
  });
})();
