// Backup e restauração: botões visíveis só para contas autorizadas
(function () {
  const $ = id => document.getElementById(id);
  const L = k => { try { return JSON.parse(localStorage.getItem('lapaz_' + k)) || null; } catch (e) { return null; } };
  const BASE = 'https://www.gstatic.com/firebasejs/10.8.1/';
  const EMAILS = ['anderson.ignis@hotmail.com', 'veronicadossantospaiva@gmail.com', 'nobrefl.machado@gmail.com'];
  const CHAVES = ['participantes', 'roteiro', 'orcamento', 'despesas', 'checklist', 'checklistPessoa', 'cambio', 'cotacoes', 'informacoes', 'documentos'];
  const CHAVE_QUEM = 'lapaz_quem_autorizado';

  document.head.insertAdjacentHTML('beforeend', `<style>
#backup-card { display:none; margin-top:24px; background:#f8f9fa; border:1px solid #e2e8f0; border-left:4px solid #7f8c8d; border-radius:12px; padding:14px; }
#backup-card.visivel { display:block; }
#backup-card .titulo { font-weight:800; color:#2c3e50; margin-bottom:4px; }
#backup-card .sub { font-size:0.85rem; color:#7f8c8d; margin-bottom:10px; }
#backup-card .botoes { display:flex; flex-wrap:wrap; gap:8px; }
#backup-card button, #backup-card label.bt { padding:9px 14px; border:none; border-radius:8px; font-weight:bold; color:#fff; cursor:pointer; font-size:0.9rem; }
#backup-card .baixar { background:#34495e; }
#backup-card .restaurar { background:#8e44ad; }
#backup-card input[type=file] { display:none; }
#backup-card .status { font-size:0.85rem; color:#7f8c8d; margin-top:8px; }
@media (prefers-color-scheme: dark) {
  #backup-card { background:#2a3744; border-color:#36485a; }
  #backup-card .titulo { color:#e4e9ee; }
}
</style>`);

  const alvo = $('checklist');
  if (!alvo) return;
  const card = document.createElement('div');
  card.id = 'backup-card';
  card.innerHTML = `
    <div class="titulo">💾 Backup dos dados</div>
    <div class="sub">Guarde o arquivo no seu Drive ou no e-mail. Ele contém nomes, valores e links.</div>
    <div class="botoes">
      <button type="button" class="baixar" id="bk-baixar">⬇️ Baixar backup</button>
      <label class="bt restaurar" for="bk-arquivo">⬆️ Restaurar backup</label>
      <input type="file" id="bk-arquivo" accept="application/json,.json">
    </div>
    <div class="status" id="bk-status"></div>`;
  alvo.append(card);

  const status = msg => { $('bk-status').textContent = msg; };

  function mostrar(sim) {
    card.classList.toggle('visivel', !!sim);
  }

  // Monta o arquivo com os dados guardados no aparelho
  function montarBackup() {
    const dados = {};
    CHAVES.forEach(k => { dados[k] = L(k) || {}; });
    return { versao: 1, gerado: new Date().toISOString(), dados };
  }

  function baixar() {
    const conteudo = JSON.stringify(montarBackup(), null, 2);
    const blob = new Blob([conteudo], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const data = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-lapaz-${data}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status('✓ Backup baixado.');
  }

  // Restaura os dados no banco: substitui o que existe para cada seção do arquivo
  async function restaurar(arquivo) {
    if (!navigator.onLine) return alert('A restauração precisa de internet.');
    let conteudo;
    try { conteudo = JSON.parse(await arquivo.text()); } catch (e) { return alert('Arquivo inválido.'); }
    if (!conteudo || conteudo.versao !== 1 || !conteudo.dados) return alert('Este arquivo não é um backup do site.');

    const confirmacao = prompt('Isto substitui os dados atuais pelos do backup.\nPara continuar, digite RESTAURAR:');
    if (confirmacao !== 'RESTAURAR') return status('Restauração cancelada.');

    try {
      const [app, db] = await Promise.all(['firebase-app.js', 'firebase-database.js'].map(f => import(BASE + f)));
      const banco = db.getDatabase(app.getApp());
      for (const chave of CHAVES) {
        const valor = conteudo.dados[chave];
        if (valor === undefined || valor === null) continue;
        await db.set(db.ref(banco, chave), valor);
      }
      status('✓ Dados restaurados. Recarregando...');
      setTimeout(() => location.reload(), 1200);
    } catch (e) {
      alert('Não foi possível restaurar: ' + e.message);
    }
  }

  $('bk-baixar').addEventListener('click', baixar);
  $('bk-arquivo').addEventListener('change', e => {
    const arquivo = e.target.files[0];
    if (arquivo) restaurar(arquivo);
    e.target.value = '';
  });

  // Mostra os botões só para contas autorizadas
  const autorizado = email => !!email && EMAILS.includes(email.toLowerCase().trim());

  // Enquanto não há conexão, usa a última conta autorizada guardada no aparelho
  mostrar(autorizado(localStorage.getItem(CHAVE_QUEM)));

  async function ouvirLogin() {
    try {
      const [app, au] = await Promise.all(['firebase-app.js', 'firebase-auth.js'].map(f => import(BASE + f)));
      const auth = au.getAuth(app.getApp());
      au.onAuthStateChanged(auth, user => {
        const ok = !!user && autorizado(user.email);
        if (ok) localStorage.setItem(CHAVE_QUEM, user.email);
        else localStorage.removeItem(CHAVE_QUEM);
        mostrar(ok);
      });
    } catch (e) {
      // Sem conexão: mantém a última situação guardada
    }
  }
  window.addEventListener('load', ouvirLogin);
})();
