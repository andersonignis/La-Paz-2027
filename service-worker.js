const CACHE_NAME = 'lapaz-cache-v58';
const FIREBASE = 'https://www.gstatic.com/firebasejs/10.8.1/';

// Arquivos guardados no aparelho já na instalação.
const ARQUIVOS = [
  './',
  './avisos-animacoes.js',
  './index.html',
  './style.css',
  './divisao.js',
  './offline.js',
  './offline-dados.js',
  './fila-offline.js',
  './roteiro-offline.js',
  './principal.js',
  './visual.css',
  './info.js',
  './documentos.js',
  './documentos-recolher.js',
  './copiar.js',
  './concluir.js',
  './toque-copia.js',
  './filtros-checklist.js',
  './formato-br.js',
  './navegacao-flutuante.js',
  './modo-agora.js',
  './resumo-dia.js',
  './historico-dias.js',
  './tema-toggle.js',
  './animacao-concluir.js',
  './entrada-suave.js',
  './conversor.js',
  './backup-dados.js',
  './categoria-despesas.js',
  './indicador-sync.js',
  './resumo-whatsapp.js',
  './controle-cambio.js',
  './relatorio-viagem.js',
  './anotacoes-recolher.js',
  './conflitos.js',
  './formularios-recolhidos.js',
  './despesas-pessoa.js',
  './despesas-cambio.js',
  './cores-pessoas.js',
  './checklist-pessoa.js',
  './contagem-legivel.js',
  './alerta-orcamento.js',
  './categoria-orcamento.js',
  './icones-categoria.js',
  './ir-roteiro.js',
  './capa.jpg',
  './manifest.json',
  FIREBASE + 'firebase-app.js',
  FIREBASE + 'firebase-database.js',
  FIREBASE + 'firebase-auth.js'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // allSettled: se um arquivo falhar, os outros são guardados mesmo assim
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(ARQUIVOS.map((arquivo) => cache.add(arquivo)))
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = req.url;

  // Ignora envios e chamadas do Firebase
  if (
    req.method !== 'GET' ||
    url.includes('firebaseio.com') ||
    url.includes('googleapis.com') ||
    url.includes('identitytoolkit')
  ) {
    return;
  }

  // Nos arquivos do próprio site, confere sempre se há versão nova
  const doSite = url.startsWith(self.location.origin);
  const rede = (doSite ? fetch(url, { cache: 'no-cache' }) : fetch(req)).then((resposta) => {
    if (resposta && resposta.status === 200) {
      const copia = resposta.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(req, copia));
    }
    return resposta;
  });

  // Sinal fraco: depois de 4 segundos usa a cópia salva
  const limite = new Promise((_, rejeitar) => setTimeout(rejeitar, 4000));

  event.waitUntil(rede.catch(() => {}));
  event.respondWith(
    Promise.race([rede, limite]).catch(() =>
      caches.match(req, { ignoreSearch: req.mode === 'navigate' })
        .then((salvo) => salvo || rede)
    )
  );
});
