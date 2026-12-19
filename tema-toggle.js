// Alternar tema claro e escuro com um toque, independente do aparelho
(function () {
  const $ = id => document.getElementById(id);
  const CHAVE = 'lapaz_tema';
  const MQ_ESCURO = /prefers-color-scheme:\s*dark/;

  // Regras alteradas, para desfazer quando o tema mudar
  let removidas = [];   // regras do modo escuro retiradas (forçar claro)
  let inseridas = [];   // regras do modo escuro copiadas para o fim (forçar escuro)

  function folhas() {
    return Array.from(document.styleSheets).filter(f => { try { return !!f.cssRules; } catch (e) { return false; } });
  }

  function regrasEscuras(sheet) {
    const achadas = [];
    Array.from(sheet.cssRules).forEach((r, i) => {
      if (r instanceof CSSMediaRule && MQ_ESCURO.test(r.media.mediaText)) achadas.push({ r, i });
    });
    return achadas;
  }

  // Desfaz as mudanças anteriores antes de aplicar outro tema
  function restaurar() {
    inseridas.forEach(({ sheet, quantidade }) => {
      for (let k = 0; k < quantidade; k++) {
        try { sheet.deleteRule(sheet.cssRules.length - 1); } catch (e) {}
      }
    });
    inseridas = [];
    removidas.sort((a, b) => a.indice - b.indice).forEach(({ sheet, indice, texto }) => {
      try { sheet.insertRule(texto, indice); } catch (e) {}
    });
    removidas = [];
  }

  // Forçar claro: retira as regras do modo escuro
  function aplicarClaro() {
    restaurar();
    folhas().forEach(sheet => {
      regrasEscuras(sheet).reverse().forEach(({ r, i }) => {
        try {
          const texto = r.cssText;
          sheet.deleteRule(i);
          removidas.push({ sheet, indice: i, texto });
        } catch (e) {}
      });
    });
  }

  // Forçar escuro: copia as regras do modo escuro para o fim das folhas, valendo sempre
  function aplicarEscuro() {
    restaurar();
    folhas().forEach(sheet => {
      let quantidade = 0;
      regrasEscuras(sheet).forEach(({ r }) => {
        Array.from(r.cssRules).forEach(interna => {
          try {
            sheet.insertRule(interna.cssText, sheet.cssRules.length);
            quantidade++;
          } catch (e) {}
        });
      });
      if (quantidade) inseridas.push({ sheet, quantidade });
    });
  }

  function aplicar(modo) {
    if (modo === 'claro') aplicarClaro();
    else if (modo === 'escuro') aplicarEscuro();
    else restaurar();
    document.documentElement.dataset.tema = modo || 'auto';
  }

  // Tema efetivo atual: o escolhido, ou o do aparelho quando estiver em automático
  function temaAtual() {
    const salvo = localStorage.getItem(CHAVE);
    if (salvo === 'claro' || salvo === 'escuro') return salvo;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
  }

  const botao = document.createElement('button');
  botao.type = 'button';
  botao.id = 'fab-tema';
  botao.className = 'btn-fab';
  botao.title = 'Alternar tema claro/escuro';
  botao.style.background = '#34495e';

  function atualizarIcone() {
    botao.textContent = temaAtual() === 'escuro' ? '☀️' : '🌙';
  }

  botao.addEventListener('click', () => {
    const novo = temaAtual() === 'escuro' ? 'claro' : 'escuro';
    localStorage.setItem(CHAVE, novo);
    aplicar(novo);
    atualizarIcone();
  });

  window.addEventListener('load', () => {
    const atualizar = $('fab-refresh');
    if (atualizar && !$('fab-tema')) atualizar.after(botao);
    atualizarIcone();

    // Aplica a escolha salva depois que os estilos dos módulos já estiverem na página
    const salvo = localStorage.getItem(CHAVE);
    setTimeout(() => {
      if (salvo === 'claro' || salvo === 'escuro') aplicar(salvo);
      atualizarIcone();
    }, 2000);
  });
})();
