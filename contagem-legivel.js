// Contagem regressiva legível no card "Próxima": troca "EM 115950 MIN" por "EM 3 MESES"
(function () {
  const REGEX = /em\s*(\d+)\s*min\b/i;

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

    // Acha o menor elemento que contém "PRÓXIMA" e a contagem
    const candidatos = Array.from(raiz.querySelectorAll('*')).filter(el => {
      const txt = el.textContent || '';
      return /pr[óo]xima/i.test(txt) && REGEX.test(txt);
    });
    if (!candidatos.length) return;

    const alvo = candidatos.find(el =>
      !Array.from(el.children).some(filho => {
        const t = filho.textContent || '';
        return /pr[óo]xima/i.test(t) && REGEX.test(t);
      })
    );
    if (!alvo) return;

    const texto = alvo.textContent;
    const m = texto.match(REGEX);
    if (!m) return;
    const novo = formatar(parseInt(m[1], 10));
    if (m[0].toUpperCase() === novo) return;

    // Só altera se o texto mudou, para não piscar a tela
    alvo.textContent = texto.replace(m[0], novo);
  }

  window.addEventListener('load', () => {
    trocar();
    setInterval(trocar, 1000);
  });
})();
