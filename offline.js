                } else {
                    if (cardSaldo) cardSaldo.style.background = '#c0392b';
                    if (labelSaldo) labelSaldo.innerText = '⚠️ Orçamento Estourado';
                }
            }
        }

        // RENDERIZAÇÃO OFFLINE DO CHECKLIST RECOLHÍVEL ORDENADO
        const checklist = ler('checklist');
        if (checklist) {
            const listaPendentes = document.getElementById('lista-checklist');
            const listaConcluidos = document.getElementById('lista-checklist-concluidos');
            const sumP = document.getElementById('summary-checklist-pendentes');
            const sumC = document.getElementById('summary-checklist-concluidos');

            if (listaPendentes && listaConcluidos) {
                listaPendentes.innerHTML = '';
                listaConcluidos.innerHTML = '';
                let qP = 0, qC = 0;

                const cArr = Object.keys(checklist).map(k => ({id: k, ...checklist[k]}));
                cArr.sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));

                cArr.forEach(item => {
                    const isC = !!item.concluido;
                    if (isC) qC++; else qP++;

                    const div = document.createElement('div');
                    div.className = 'checklist-item ' + (isC ? 'checked' : '');
                    const detalheHtml = item.detalhe ? `<br><small class="checklist-detalhe">📝 ${item.detalhe}</small>` : '';
                    div.innerHTML = `
                        <div style="flex: 1;">
                            <span class="titulo-checklist" style="font-size: 1.05rem; font-weight: 500;">${item.desc}</span>
                            ${detalheHtml}
                        </div>
                    `;
                    if (isC) listaConcluidos.appendChild(div); else listaPendentes.appendChild(div);
                });

                if (sumP) sumP.textContent = '📌 Itens Pendentes (' + qP + ')';
                if (sumC) sumC.textContent = '✅ Itens Concluídos (' + qC + ')';
            }
        }

        calcularBalançoESplitwise(participantes, orcamento, despesas, cotBs, cotUsd);
    })();
