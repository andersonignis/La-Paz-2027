// Contagem regressiva legível no card "Próxima": troca "EM 116023 MIN" por "EM 3 MESES"
(function () {
  const REGEX = /EM (\d+) MIN\b/;

  function formatar(minutos) {
    if (minutos < 60) return `EM ${minutos} MIN`;
    const horas = Math.floor(minutos / 60);
    if (horas < 24) return `EM ${horas} H`;
    const dias = Math.floor(minutos / 1440);
    if (dias < 60) return `EM ${dias} ${dias === 1 ? 'DIA' : 'DIAS'}`;
    const meses = Math.round(dias / 30);
    return `EM ${meses} ${meses === 1 ? 'MÊS' : 'MESES'}`;
  }

  function trocar() {
    const raiz = document.querySelector('.container');
    if (!raiz) return;
    const caminhador = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    let no;
    while ((no = caminhador.nextNode())) {
      const m = no.nodeValue.match(REGEX);
      if (m) {
        const novo = formatar(parseInt(m[1], 10));
        const atual = m[0];
        if (atual !== novo) no.nodeValue = no.nodeValue.replace(atual, novo);
        // Confere só o primeiro encontrado, que é o card Próxima
        break;
      }
    }
  }

  // Intervalo simples (sem observar mudanças, para não travar a página)
  window.addEventListener('load', () => {
    trocar();
    setInterval(trocar, 1000);
  });
})();
