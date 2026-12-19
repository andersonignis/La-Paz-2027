// Padroniza valores no formato brasileiro: R$ 1250.00 -> R$ 1.250,00 (e Bs, US$, cotações)
(function () {
  const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const brl = (inteiro, centavos) => fmt.format(Number(inteiro + '.' + centavos));

  const RE_MOEDA = /(R\$|US\$|Bs)(\s*)(-?\d+)\.(\d{2})(?!\d)/g;   // R$ 1250.00, Bs 0.00, US$ 5.50
  const RE_COT = /(=\s*)(\d+)\.(\d{2})(?!\d)/g;                    // "1 Bs = 0.49"
  const RE_SOLTO = /^(\s*)(-?\d+)\.(\d{2})(\s*)$/;                 // número sozinho (sem R$ no mesmo texto)
  const TABELAS = '#tabela-orcamento, #tabela-despesas, #tabela-balanco-individual';
  // Valores que aparecem em campos próprios, sem o "R$" no mesmo texto
  const CAMPOS = '#total-orcamento, #total-orcamento-por-pessoa, #ref-orcamento, #valor-saldo, #total-despesa';
  const IGNORAR = 'input, textarea, select, option, script, style';

  function converter(texto, soltoOk) {
    let n = texto.replace(RE_MOEDA, (m, p, sp, i, c) => p + sp + brl(i, c));
    n = n.replace(RE_COT, (m, p, i, c) => p + brl(i, c));
    if (soltoOk) n = n.replace(RE_SOLTO, (m, a, i, c, b) => a + brl(i, c) + b);
    return n;
  }

  function varrer() {
    const caminhante = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nos = [];
    while (caminhante.nextNode()) nos.push(caminhante.currentNode);

    nos.forEach(no => {
      const pai = no.parentElement;
      if (!pai || pai.closest(IGNORAR)) return;
      const texto = no.textContent;
      if (!/\d\.\d{2}/.test(texto)) return;
      const soltoOk = !!pai.closest(TABELAS) || pai.matches(CAMPOS);
      const novo = converter(texto, soltoOk);
      if (novo !== texto) no.textContent = novo;
    });
  }

  window.addEventListener('load', () => {
    setTimeout(varrer, 1500);
    // O site redesenha as tabelas e os totais com frequência: refaz a formatação
    setInterval(varrer, 1000);
  });
})();
