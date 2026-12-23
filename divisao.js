  function calcularBalançoESplitwise(participantesObj, orcamentoObj, despesasObj, cotBs, cotUsd) {
        const nomesParticipantes = participantesObj ? Object.values(participantesObj).map(p => p.nome.trim()) : [];
        if (nomesParticipantes.length === 0) return;

        function converterMoeda(val, moeda) {
            const num = parseFloat(val) || 0;
            if (moeda === 'Bs') return num * cotBs;
            if (moeda === 'US$') return num * cotUsd;
            return num;
        }

        const balanco = {};
        nomesParticipantes.forEach(nome => {
            balanco[nome] = {
                metaPlanejada: 0,
                gastoConsumido: 0,
                pagoDoBolso: 0
            };
        });

        if (orcamentoObj) {
            Object.values(orcamentoObj).forEach(item => {
                const totalBRL = converterMoeda(item.valor, item.moeda);
                const tipo = item.tipo || "Dividido";
                const divStr = item.dividido || "Todos do grupo";

                let listaConsumidores = [];
                if (divStr === "Todos do grupo") {
                    listaConsumidores = [...nomesParticipantes];
                } else {
                    listaConsumidores = divStr.split(',').map(s => s.trim()).filter(s => nomesParticipantes.includes(s));
                }
                if (listaConsumidores.length === 0) listaConsumidores = [...nomesParticipantes];

                if (tipo === "Dividido") {
                    const cota = totalBRL / listaConsumidores.length;
                    listaConsumidores.forEach(n => {
                        if (balanco[n]) balanco[n].metaPlanejada += cota;
                    });
                } else {
                    listaConsumidores.forEach(n => {
                        if (balanco[n]) balanco[n].metaPlanejada += totalBRL;
                    });
                }
            });
        }

        if (despesasObj) {
            Object.values(despesasObj).forEach(d => {
                const totalBRL = d.cotacaoLanc && d.moeda === 'Bs' ? (parseFloat(d.valor) || 0) * d.cotacaoLanc.bs
                    : d.cotacaoLanc && d.moeda === 'US$' ? (parseFloat(d.valor) || 0) * d.cotacaoLanc.usd
                    : converterMoeda(d.valor, d.moeda);
                const pagador = (d.pagador || '').trim();
                const divStr = d.dividido || "Todos do grupo";

                if (balanco[pagador]) {
                    balanco[pagador].pagoDoBolso += totalBRL;
                }

                let listaConsumidores = [];
                if (divStr === "Todos do grupo") {
                    listaConsumidores = [...nomesParticipantes];
                } else {
                    listaConsumidores = divStr.split(',').map(s => s.trim()).filter(s => nomesParticipantes.includes(s));
                }
                if (listaConsumidores.length === 0) listaConsumidores = [...nomesParticipantes];

                const cota = totalBRL / listaConsumidores.length;
                listaConsumidores.forEach(n => {
                    if (balanco[n]) balanco[n].gastoConsumido += cota;
                });
            });
        }

        const tabelaBalanco = document.getElementById('tabela-balanco-individual');
        if (tabelaBalanco) {
            tabelaBalanco.innerHTML = '';
            nomesParticipantes.forEach(nome => {
                const dados = balanco[nome];
                const saldoPessoal = dados.metaPlanejada - dados.gastoConsumido;
                const saldoCreditoDebito = dados.pagoDoBolso - dados.gastoConsumido;

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><strong>${nome}</strong></td>
                    <td>R$ ${dados.metaPlanejada.toFixed(2)}</td>
                    <td style="color: #d35400; font-weight: bold;">R$ ${dados.gastoConsumido.toFixed(2)}</td>
                    <td style="color: ${saldoPessoal >= 0 ? '#27ae60' : '#c0392b'}; font-weight: bold;">
                        ${saldoPessoal >= 0 ? '✓ Sobrando R$ ' + saldoPessoal.toFixed(2) : '⚠️ Estourou R$ ' + Math.abs(saldoPessoal).toFixed(2)}
                    </td>
                    <td>R$ ${dados.pagoDoBolso.toFixed(2)}</td>
                    <td style="font-weight: bold; color: ${saldoCreditoDebito >= 0 ? '#27ae60' : '#c0392b'};">
                        ${saldoCreditoDebito >= 0 ? '+ Tem a receber R$ ' + saldoCreditoDebito.toFixed(2) : '- Deve pagar R$ ' + Math.abs(saldoCreditoDebito).toFixed(2)}
                    </td>
                `;
                tabelaBalanco.appendChild(tr);
            });
        }

        let devedores = [];
        let credores = [];

        nomesParticipantes.forEach(nome => {
            const saldoLiq = balanco[nome].pagoDoBolso - balanco[nome].gastoConsumido;
            if (saldoLiq < -0.01) {
                devedores.push({ nome: nome, valor: Math.abs(saldoLiq) });
            } else if (saldoLiq > 0.01) {
                credores.push({ nome: nome, valor: saldoLiq });
            }
        });

        const listaAcertos = document.getElementById('lista-acertos-contas');
        if (listaAcertos) {
            listaAcertos.innerHTML = '';
            if (devedores.length === 0 && credores.length === 0) {
                listaAcertos.innerHTML = '<p style="color: #27ae60; font-weight: bold;">🎉 Tudo liquidado! Ninguém deve nada a ninguém no momento.</p>';
                return;
            }

            let i = 0, j = 0;
            while (i < devedores.length && j < credores.length) {
                const devedor = devedores[i];
                const credor = credores[j];
                const minValor = Math.min(devedor.valor, credor.valor);

                const card = document.createElement('div');
                card.className = 'card-acerto';
                card.innerHTML = `
                    <div>
                        <strong>👤 ${devedor.nome}</strong> deve transferir para <strong>👤 ${credor.nome}</strong>
                    </div>
                    <div style="font-size: 1.1rem; font-weight: bold; color: #2980b9;">
                        R$ ${minValor.toFixed(2)}
                    </div>
                `;
                listaAcertos.appendChild(card);

                devedor.valor -= minValor;
                credor.valor -= minValor;

                if (devedor.valor < 0.01) i++;
                if (credor.valor < 0.01) j++;
            }
        }
    }
