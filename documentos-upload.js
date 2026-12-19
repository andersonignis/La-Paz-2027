// Envio de documentos pelo site: sobe ao Google Drive, compartilha com as contas da viagem e cria o cartão
(function () {
  const CLIENT_ID = '788839954070-0i78adb0m3dh3fn8iqt8rtnd52lu0p8g.apps.googleusercontent.com';
  const SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const EMAILS = ['anderson.ignis@hotmail.com', 'veronicadossantospaiva@gmail.com', 'nobrefl.machado@gmail.com'];
  const TIPOS = { documento: '🪪 Documento', ingresso: '🎟️ Ingresso', boleto: '🧾 Boleto', passagem: '🚌 Passagem', hospedagem: '🏨 Hospedagem', outro: '📄 Outro' };
  const LIMITE_MB = 5;
  const $ = id => document.getElementById(id);

  document.head.insertAdjacentHTML('beforeend', `<style>
#upload-doc { background:#f8f9fa; border:1px solid #e2e8f0; border-left:4px solid #8e44ad; border-radius:8px; padding:12px; margin:12px 0; }
#upload-doc .campos { display:flex; flex-wrap:wrap; gap:8px; }
#upload-doc select, #upload-doc input { padding:8px; border:1px solid #ccc; border-radius:6px; font:inherit; flex:1; min-width:140px; }
#upload-doc button { padding:9px 14px; background:#8e44ad; color:#fff; border:none; border-radius:8px; font-weight:bold; }
#upload-doc .status { font-size:0.85rem; color:#7f8c8d; margin-top:8px; }
</style>`);

  const box = document.querySelector('#documentos .box-drive');
  if (!box) return;
  const painel = document.createElement('form');
  painel.id = 'upload-doc';
  painel.innerHTML = `
    <strong>📤 Enviar documento para a viagem</strong>
    <div class="campos" style="margin-top:8px;">
      <select id="ud-tipo">${Object.entries(TIPOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
      <input type="text" id="ud-nome" placeholder="Nome do cartão (ex: Passagem até Cobija)" required>
      <input type="date" id="ud-data" title="Data de uso ou vencimento (opcional)">
      <input type="file" id="ud-arquivo" accept="application/pdf,image/*" required>
      <button type="submit" id="ud-enviar">Enviar e criar cartão</button>
    </div>
    <div class="status" id="ud-status">Entre com sua conta Google autorizada. Arquivos de até ${LIMITE_MB} MB.</div>`;
  box.insertAdjacentElement('afterend', painel);

  const status = msg => { $('ud-status').textContent = msg; };

  // Carrega o login do Google (Identity Services) só quando precisar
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

  // Pede permissão de acesso ao Drive (só para arquivos enviados pelo site)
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

  // Envio multipart: metadados + arquivo em uma requisição
  async function subirArquivo(arquivo, token) {
    const meta = { name: arquivo.name };
    const limite = 'lapaz' + Date.now();
    const corpo = new Blob([
      `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`,
      `--${limite}\r\nContent-Type: ${arquivo.type || 'application/octet-stream'}\r\n\r\n`,
      arquivo,
      `\r\n--${limite}--`
    ]);
    const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': `multipart/related; boundary=${limite}` },
      body: corpo
    });
    if (!r.ok) throw new Error('Falha no envio (código ' + r.status + ').');
    return r.json();
  }

  // Dá permissão de leitura para as contas da viagem
  async function compartilhar(id, token, dono) {
    for (const email of EMAILS) {
      if (email.toLowerCase() === (dono || '').toLowerCase()) continue;
      await fetch(`https://www.googleapis.com/drive/v3/files/${id}/permissions?sendNotificationEmail=false`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'user', role: 'reader', emailAddress: email })
      });
    }
  }

  // Firebase (mesmo projeto do site)
  const base = 'https://www.gstatic.com/firebasejs/10.8.1/';
  let db = null, auth = null, push = null, ref = null;
  Promise.all(['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(base + f)))
    .then(([app, bd, au]) => {
      db = bd.getDatabase(app.getApp());
      auth = au.getAuth(app.getApp());
      push = bd.push;
      ref = bd.ref;
    })
    .catch(() => status('Sem conexão. O envio só funciona online.'));

  painel.addEventListener('submit', async e => {
    e.preventDefault();
    if (!navigator.onLine) return alert('Sem internet. O envio só funciona online.');
    if (!auth || !auth.currentUser) return alert('⚠️ Entre com uma conta Google autorizada no topo da página.');

    const arquivo = $('ud-arquivo').files[0];
    if (!arquivo) return;
    if (arquivo.size > LIMITE_MB * 1024 * 1024) {
      return alert(`O arquivo tem mais de ${LIMITE_MB} MB. Reduza a foto ou use o formulário roxo.`);
    }

    const botao = $('ud-enviar');
    botao.disabled = true;
    try {
      status('Pedindo permissão do Google Drive...');
      await carregarGIS();
      const token = await pegarToken();

      status('Enviando arquivo...');
      const arq = await subirArquivo(arquivo, token);

      status('Compartilhando com a viagem...');
      await compartilhar(arq.id, token, auth.currentUser.email);

      status('Criando cartão...');
      await push(ref(db, 'documentos'), {
        tipo: $('ud-tipo').value,
        nome: $('ud-nome').value.trim(),
        data: $('ud-data').value,
        link: arq.webViewLink,
        pago: false,
        ordem: Date.now()
      });

      painel.reset();
      status('✓ Documento enviado e cartão criado.');
    } catch (err) {
      alert('Não foi possível enviar: ' + err.message);
      status('Tente novamente.');
    } finally {
      botao.disabled = false;
    }
  });
})();
