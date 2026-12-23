import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
    import { getDatabase, ref, push, onValue, remove, update, set } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-database.js";
    import { getAuth, signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./service-worker.js')
                .then(() => console.log("Service Worker ativo."))
                .catch(err => console.log("Falha ao registrar Service Worker:", err));
        });
    }

    const EMAILS_AUTORIZADOS = [
        "anderson.ignis@hotmail.com",
        "veronicadossantospaiva@gmail.com",
        "nobrefl.machado@gmail.com"
    ];

    const firebaseConfig = {
        apiKey: "AIzaSyCteFGVFOBDt_yMUZUCqS0RJ5hfF2A-Yoc",
        authDomain: "la-paz-2027-36647.firebaseapp.com",
        projectId: "la-paz-2027-36647",
        storageBucket: "la-paz-2027-36647.firebasestorage.app",
        messagingSenderId: "788839954070",
        appId: "1:788839954070:web:8ba90f1a5edfc17695b4b7",
        databaseURL: "https://la-paz-2027-36647-default-rtdb.firebaseio.com"
    };

    const app = initializeApp(firebaseConfig);
    const db = getDatabase(app);
    const auth = getAuth(app);
    const provider = new GoogleAuthProvider();

    let currentUser = null;
    let totalReaisOrcamentoAtual = 0;
    let totalParticipantesCount = 1;
    let participantesCache = {};
    let orcamentoCache = {};
    let dadosDespesasDB = {};
    let checklistCache = {};

    function salvarCacheLocal(chave, dados) {
        try {
            localStorage.setItem('lapaz_' + chave, JSON.stringify(dados));
        } catch (e) {
            console.warn("Erro ao salvar cache local", e);
        }
    }

    function dispararCalculoSplitwiseGeral() {
        const cotacoes = getCotacoes();
        calcularBalançoESplitwise(participantesCache, orcamentoCache, dadosDespesasDB, cotacoes.bs, cotacoes.usd);
    }

    const btnToggleMenu = document.getElementById('btn-toggle-menu');
    const fabMenu = document.getElementById('fab-menu');
    const btnVoltarTopo = document.getElementById('btn-voltar-topo');

    btnToggleMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        fabMenu.classList.toggle('active');
        btnToggleMenu.textContent = fabMenu.classList.contains('active') ? '✕' : '☰';
    });

    btnVoltarTopo.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    fabMenu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            fabMenu.classList.remove('active');
            btnToggleMenu.textContent = '☰';
        });
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.fab-container')) {
            fabMenu.classList.remove('active');
            btnToggleMenu.textContent = '☰';
        }
    });

    function detectarLocalizacao(texto) {
        const t = (texto || '').toLowerCase();
        if (t.includes('rio branco')) return 'Rio Branco, AC, Brasil';
        if (t.includes('brasiléia') || t.includes('brasileia')) return 'Brasiléia, AC, Brasil';
        if (t.includes('epitaciolândia') || t.includes('epitaciolandia')) return 'Epitaciolândia, AC, Brasil';
        if (t.includes('cobija')) return 'Cobija, Pando, Bolívia';
        if (t.includes('la paz') || t.includes('tiwanaku') || t.includes('copacabana')) return 'La Paz, Bolívia';
        return '';
    }

    function gerarLinkGoogleAgenda(item) {
        const dataPura = item.data.replace(/-/g, '');
        const horaInicioPura = item.hora.replace(':', '') + '00';
        
        let horaFimPura = '';
        if (item.horaFim && item.horaFim.includes(':')) {
            horaFimPura = item.horaFim.replace(':', '') + '00';
        } else {
            const partesHora = item.hora.split(':').map(Number);
            let hFim = partesHora[0] + 1;
            let mFim = partesHora[1] + 30;
            if (mFim >= 60) {
                hFim += Math.floor(mFim / 60);
                mFim = mFim % 60;
            }
            if (hFim >= 24) hFim = 23;
            horaFimPura = String(hFim).padStart(2, '0') + String(mFim).padStart(2, '0') + '00';
        }

        const datasFormatadas = `${dataPura}T${horaInicioPura}/${dataPura}T${horaFimPura}`;
        const titulo = encodeURIComponent(item.desc + " - Viagem La Paz 🇧🇴");
        let detalhes = encodeURIComponent("Atividade planejada da viagem para La Paz 2027.");
        if (item.link) {
            detalhes += encodeURIComponent("\n\nLink / Reserva: " + item.link);
        }

        const localDetectado = detectarLocalizacao(item.desc);
        const paramLocal = localDetectado ? `&location=${encodeURIComponent(localDetectado)}` : '';

        return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${titulo}&dates=${datasFormatadas}&details=${detalhes}${paramLocal}`;
    }

    const authLoggedOut = document.getElementById('auth-logged-out');
    const authLoggedIn = document.getElementById('auth-logged-in');
    const userName = document.getElementById('user-name');
    const userPhoto = document.getElementById('user-photo');

    function emailEstaAutorizado(email) {
        if (!email) return false;
        if (EMAILS_AUTORIZADOS.length === 0) return true;
        return EMAILS_AUTORIZADOS.map(e => e.toLowerCase().trim()).includes(email.toLowerCase().trim());
    }

    onAuthStateChanged(auth, (user) => {
        if (user) {
            if (!emailEstaAutorizado(user.email)) {
                alert(`⚠️ Acesso de Edição Negado!\n\nA conta (${user.email}) não está na lista de administradores desta viagem.\nVocê permanecerá apenas no modo de visualização.`);
                signOut(auth);
                currentUser = null;
                authLoggedOut.style.display = 'flex';
                authLoggedIn.style.display = 'none';
                return;
            }

            currentUser = user;
            authLoggedOut.style.display = 'none';
            authLoggedIn.style.display = 'flex';
            userName.textContent = user.displayName || user.email;
            userPhoto.src = user.photoURL || 'https://via.placeholder.com/28';
        } else {
            currentUser = null;
            authLoggedOut.style.display = 'flex';
            authLoggedIn.style.display = 'none';
        }
    });

    document.getElementById('btn-login-google').addEventListener('click', async () => {
        try {
            await signInWithPopup(auth, provider);
        } catch (error) {
            alert("Erro ao autenticar com o Google: " + error.message);
        }
    });

    document.getElementById('btn-logout').addEventListener('click', () => {
        signOut(auth);
    });

    function verificarAutenticado() {
        if (!currentUser) {
            alert("⚠️ É necessário entrar com uma conta Google autorizada no topo da página para salvar ou editar dados.");
            return false;
        }
        if (!emailEstaAutorizado(currentUser.email)) {
            alert("⚠️ Sua conta não possui permissão para modificar os dados da viagem.");
            return false;
        }
        return true;
    }

    const participantesRef = ref(db, 'participantes');
    
    window.excluirParticipante = function(id) {
        if (!verificarAutenticado()) return;
        if(confirm("Remover este participante?")) {
            remove(ref(db, 'participantes/' + id));
        }
    };

    function renderizarParticipantes(data) {
        const containerHtml = document.getElementById('lista-participantes');
        containerHtml.innerHTML = '';
        
        const pagadorDespesa = document.getElementById('pagador-despesa');
        let optionsHtml = '<option value="" disabled selected>Quem pagou?</option>';
        
        const divOrcamento = document.getElementById('divisao-orcamento-container');
        const divDespesa = document.getElementById('divisao-despesa-container');
        let checkboxesHtml = '<label><input type="checkbox" value="Todos do grupo"> Todos do grupo</label>';

        participantesCache = data || {};

        if (data && Object.keys(data).length > 0) {
            const keys = Object.keys(data);
            totalParticipantesCount = keys.length || 1;

            keys.forEach(key => {
                const nome = data[key].nome;
                containerHtml.innerHTML += `<div class="badge-participante">${nome} <span onclick="window.excluirParticipante('${key}')" title="Remover">✖</span></div>`;
                optionsHtml += `<option value="${nome}">${nome}</option>`;
                checkboxesHtml += `<label><input type="checkbox" value="${nome}"> ${nome}</label>`;
            });
        } else {
            totalParticipantesCount = 1;
            containerHtml.innerHTML = '<p style="color: #7f8c8d; font-style: italic;">Adicione os participantes acima para liberar as opções de divisão.</p>';
        }

        pagadorDespesa.innerHTML = optionsHtml;
        divOrcamento.innerHTML = checkboxesHtml;
        divDespesa.innerHTML = checkboxesHtml;

        atualizarVisualOrcamento();
        dispararCalculoSplitwiseGeral();
    }

    onValue(participantesRef, (snapshot) => {
        const data = snapshot.val();
        salvarCacheLocal('participantes', data);
        renderizarParticipantes(data);
    });

    document.getElementById('form-participante').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!verificarAutenticado()) return;
        const nomeInput = document.getElementById('nome-participante');
        push(participantesRef, { nome: nomeInput.value.trim() });
        nomeInput.value = '';
    });

    function obterDivisaoSelecionada(containerId) {
        const container = document.getElementById(containerId);
        const checkboxes = container.querySelectorAll('input[type="checkbox"]:checked');
        let selecionados = [];
        checkboxes.forEach(cb => selecionados.push(cb.value));
        
        if (selecionados.length === 0) return "Não informado";
        if (selecionados.includes("Todos do grupo")) return "Todos do grupo";
        return selecionados.join(', ');
    }

    function setarDivisaoSelecionada(containerId, valorSalvo) {
        const container = document.getElementById(containerId);
        const checkboxes = container.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach(cb => {
            if (valorSalvo === "Todos do grupo" && cb.value === "Todos do grupo") {
                cb.checked = true;
            } else if (valorSalvo && valorSalvo.includes(cb.value) && cb.value !== "Todos do grupo") {
                cb.checked = true;
            } else {
                cb.checked = false;
            }
        });
    }

    const inputCotacaoBs = document.getElementById('cotacao-bs');
    const inputCotacaoUsd = document.getElementById('cotacao-usd');
    const statusCambio = document.getElementById('status-cambio');
    const cambioRef = ref(db, 'cambio');
    let timeoutSalvarCambio = null;

    function aplicarDadosCambio(dadosCambio) {
        if (dadosCambio) {
            if (dadosCambio.bs) inputCotacaoBs.value = parseFloat(dadosCambio.bs).toFixed(2);
            if (dadosCambio.usd) inputCotacaoUsd.value = parseFloat(dadosCambio.usd).toFixed(2);
            atualizarVisualOrcamento();
            atualizarVisualDespesas();
            dispararCalculoSplitwiseGeral();
        }
    }

    onValue(cambioRef, (snapshot) => {
        const dadosCambio = snapshot.val();
        if (dadosCambio) {
            salvarCacheLocal('cambio', dadosCambio);
            aplicarDadosCambio(dadosCambio);
            if (statusCambio) statusCambio.textContent = "✓ Sincronizado";
        }
    });

    function salvarCambioNoFirebase() {
        if (!verificarAutenticado()) return;
        const bsVal = parseFloat(inputCotacaoBs.value) || 0.85;
        const usdVal = parseFloat(inputCotacaoUsd.value) || 5.50;

        if (statusCambio) statusCambio.textContent = "Salvando...";

        const payload = {
            bs: bsVal,
            usd: usdVal,
            atualizadoPor: currentUser ? currentUser.email : "desconhecido",
            dataAtualizacao: new Date().toISOString()
        };
        salvarCacheLocal('cambio', payload);

        set(cambioRef, payload).then(() => {
            if (statusCambio) statusCambio.textContent = "✓ Salvo para o grupo";
            setTimeout(() => { if (statusCambio) statusCambio.textContent = ""; }, 2500);
        });
    }

    function dispararSalvarCambio() {
        atualizarVisualOrcamento();
        atualizarVisualDespesas();
        dispararCalculoSplitwiseGeral();
        clearTimeout(timeoutSalvarCambio);
        timeoutSalvarCambio = setTimeout(salvarCambioNoFirebase, 800);
    }

    inputCotacaoBs.addEventListener('input', dispararSalvarCambio);
    inputCotacaoUsd.addEventListener('input', dispararSalvarCambio);

    function getCotacoes() {
        return {
            bs: parseFloat(inputCotacaoBs.value) || 0.85,
            usd: parseFloat(inputCotacaoUsd.value) || 5.50
        };
    }

    function converterParaBRL(valor, moeda) {
        const cotacoes = getCotacoes();
        let val = parseFloat(valor);
        if (moeda === 'Bs') return val * cotacoes.bs;
        if (moeda === 'US$') return val * cotacoes.usd;
        return val;
    }

    function exportarCSV(nomeArquivo, cabecalhos, linhas) {
        let csvContent = cabecalhos.join(";") + "\r\n";
        linhas.forEach(linha => {
            const linhaLimpa = linha.map(item => `"${String(item ?? '').replace(/"/g, '""')}"`);
            csvContent += linhaLimpa.join(";") + "\r\n";
        });

        const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", nomeArquivo);
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    let mesAtualCal = 2;
    let anoAtualCal = 2027;
    let dataSelecionadaCal = "2027-03-13";

    const nomesMeses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
    const nomesDiasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

    function carregarAtividadeParaEdicao(id) {
        if (!verificarAutenticado()) return;
        if (roteiroCache && roteiroCache[id]) {
            const item = roteiroCache[id];
            document.getElementById('data-roteiro').value = item.data;
            document.getElementById('hora-roteiro').value = item.hora;
            document.getElementById('hora-fim-roteiro').value = item.horaFim || '';
            document.getElementById('desc-roteiro').value = item.desc;
            document.getElementById('link-roteiro').value = item.link || '';
            document.getElementById('endereco-roteiro').value = item.endereco || '';
            document.getElementById('edit-id-roteiro').value = id;
            document.getElementById('btn-salvar-roteiro').textContent = "Atualizar Atividade";
            window.scrollTo({ top: document.getElementById('roteiro').offsetTop - 20, behavior: 'smooth' });
        }
    }

    function renderizarCalendario() {
        const grid = document.getElementById('grid-calendario');
        const label = document.getElementById('label-mes-ano');
        grid.innerHTML = '';
        label.textContent = `${nomesMeses[mesAtualCal]} ${anoAtualCal}`;

        nomesDiasSemana.forEach(d => {
            const el = document.createElement('div');
            el.className = 'cal-day-label';
            el.textContent = d;
            grid.appendChild(el);
        });

        const primeiroDiaSemana = new Date(anoAtualCal, mesAtualCal, 1).getDay();
        const totalDiasMes = new Date(anoAtualCal, mesAtualCal + 1, 0).getDate();

        for (let i = 0; i < primeiroDiaSemana; i++) {
            const vazio = document.createElement('div');
            vazio.className = 'cal-day empty';
            grid.appendChild(vazio);
        }

        const diasComAtividades = new Set();
        if (roteiroCache) {
            Object.values(roteiroCache).forEach(item => {
                if (item && item.data) diasComAtividades.add(item.data);
            });
        }

        for (let dia = 1; dia <= totalDiasMes; dia++) {
            const dataIso = `${anoAtualCal}-${String(mesAtualCal + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
            const diaEl = document.createElement('div');
            diaEl.className = 'cal-day';
            diaEl.textContent = dia;

            if (diasComAtividades.has(dataIso)) {
                diaEl.classList.add('has-events');
            }

            if (dataIso === dataSelecionadaCal) {
                diaEl.classList.add('selected');
            }

            diaEl.addEventListener('click', () => {
                dataSelecionadaCal = dataIso;
                renderizarCalendario();
                renderizarAgendaDoDia();
            });

            grid.appendChild(diaEl);
        }
    }

    function renderizarAgendaDoDia() {
        const container = document.getElementById('corpo-agenda-dia');
        const titulo = document.getElementById('titulo-dia-selecionado');
        container.innerHTML = '';

        const partes = dataSelecionadaCal.split('-');
        titulo.textContent = `📅 ${partes[2]}/${partes[1]}/${partes[0]}`;

        const atividadesDoDia = [];
        if (roteiroCache) {
            Object.keys(roteiroCache).forEach(k => {
                const ativ = roteiroCache[k];
                if (ativ && ativ.data === dataSelecionadaCal) {
                    atividadesDoDia.push({ id: k, ...ativ });
                }
            });
        }

        atividadesDoDia.sort((a, b) => (a.hora > b.hora ? 1 : -1));

        const slotsReferencia = [
            { hora: "08:00", periodo: "Manhã" },
            { hora: "10:30", periodo: "Meio da Manhã" },
            { hora: "13:30", periodo: "Início da Tarde" },
            { hora: "16:00", periodo: "Fim da Tarde" },
            { hora: "19:30", periodo: "Noite / Jantar" }
        ];

        if (atividadesDoDia.length === 0) {
            container.innerHTML = `
                <div style="background: #fdfefe; border: 1px dashed #bdc3c7; padding: 12px; border-radius: 6px; text-align: center; color: #7f8c8d; margin-bottom: 12px;">
                    Dia totalmente livre! Nenhum passeio programado ainda.
                </div>
            `;
        } else {
            atividadesDoDia.forEach(ativ => {
                const item = document.createElement('div');
                item.className = 'timeline-item timeline-ocupado';
                const horaFimTexto = ativ.horaFim ? ` às ${ativ.horaFim}` : '';
                const urlGcal = gerarLinkGoogleAgenda(ativ);

                item.innerHTML = `
                    <div style="flex: 1;">
                        <strong>⏰ ${ativ.hora}${horaFimTexto}</strong> - <span>${ativ.desc}</span>
                    </div>
                    <div style="display: flex; gap: 5px; align-items: center;">
                        <a href="${urlGcal}" target="_blank" rel="noopener noreferrer" class="btn-agenda-calendar" title="Adicionar ao Google Agenda">📅</a>
<button class="btn-agenda-edit" data-id="${ativ.id}" title="Editar">✏️</button>
<button class="btn-agenda-edit" onclick="marcarFeito('${ativ.id}', ${!ativ.concluido})" title="Marcar como feito" style="background:#27ae60;">${ativ.concluido ? '✅' : '☑️'}</button>
                    </div>
                `;
                container.appendChild(item);
            });

            container.querySelectorAll('.btn-agenda-edit').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const id = e.target.getAttribute('data-id');
                    carregarAtividadeParaEdicao(id);
                });
            });
        }

        function horarioConflita(horaSlot) {
            const minSlot = parseInt(horaSlot.split(':')[0], 10) * 60 + parseInt(horaSlot.split(':')[1], 10);
            return atividadesDoDia.some(a => {
                const minInicio = parseInt(a.hora.split(':')[0], 10) * 60 + parseInt(a.hora.split(':')[1], 10);
                let minFim = minInicio + 90;
                if (a.horaFim) {
                    minFim = parseInt(a.horaFim.split(':')[0], 10) * 60 + parseInt(a.horaFim.split(':')[1], 10);
                }
                return minSlot >= minInicio && minSlot < minFim;
            });
        }

        const sugestoesVagas = slotsReferencia.filter(s => !horarioConflita(s.hora));

        if (sugestoesVagas.length > 0) {
            const headerVagos = document.createElement('div');
            headerVagos.style.cssText = "font-size: 0.85rem; font-weight: bold; color: #27ae60; margin-top: 15px; margin-bottom: 8px;";
            headerVagos.textContent = "💡 Horários livres:";
            container.appendChild(headerVagos);

            sugestoesVagas.forEach(slot => {
                const itemVago = document.createElement('div');
                itemVago.className = 'timeline-item timeline-vago';
                itemVago.innerHTML = `
                    <div>
                        <strong>⏰ ${slot.hora}</strong> (${slot.periodo}) - <em style="color: #95a5a6;">Horário Livre</em>
                    </div>
                    <button class="btn-preencher-slot" data-hora="${slot.hora}" data-data="${dataSelecionadaCal}">+ Preencher</button>
                `;
                container.appendChild(itemVago);
            });

            container.querySelectorAll('.btn-preencher-slot').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const hora = e.target.getAttribute('data-hora');
                    const data = e.target.getAttribute('data-data');
                    document.getElementById('data-roteiro').value = data;
                    document.getElementById('hora-roteiro').value = hora;
                    document.getElementById('hora-fim-roteiro').value = '';
                    document.getElementById('desc-roteiro').focus();
                    window.scrollTo({ top: document.getElementById('roteiro').offsetTop - 20, behavior: 'smooth' });
                });
            });
        }
    }

    document.getElementById('btn-mes-ant').addEventListener('click', () => {
        mesAtualCal--;
        if (mesAtualCal < 0) { mesAtualCal = 11; anoAtualCal--; }
        renderizarCalendario();
    });
    document.getElementById('btn-mes-prox').addEventListener('click', () => {
        mesAtualCal++;
        if (mesAtualCal > 11) { mesAtualCal = 0; anoAtualCal++; }
        renderizarCalendario();
    });

    const roteiroRef = ref(db, 'roteiro');
    let dadosRoteiroCSV = [];
    let roteiroCache = {};

    function atualizarSelectRoteiro(idAtividadeSendoEditada = null) {
        const selectRoteiro = document.getElementById('select-roteiro-orcamento');
        selectRoteiro.innerHTML = '<option value="">Selecione uma atividade pendente do Roteiro (ou digite abaixo)</option>';

        const nomesJaOrcados = new Set();
        if (orcamentoCache) {
            Object.keys(orcamentoCache).forEach(k => {
                const item = orcamentoCache[k];
                if (k !== idAtividadeSendoEditada && item && item.desc) {
                    nomesJaOrcados.add(item.desc.trim().toLowerCase());
                }
            });
        }

        if (roteiroCache) {
            const roteiroArray = Object.keys(roteiroCache).map(key => ({ id: key, ...roteiroCache[key] }));
            roteiroArray.sort((a, b) => new Date(`${a.data}T${a.hora}`) - new Date(`${b.data}T${b.hora}`));

            let pendentes = 0;
            roteiroArray.forEach(item => {
                const jaExiste = nomesJaOrcados.has(item.desc.trim().toLowerCase());
                if (!jaExiste) {
                    pendentes++;
                    const partesData = item.data.split('-');
                    const dataFormatada = `${partesData[2]}/${partesData[1]}/${partesData[0]}`;
                    selectRoteiro.innerHTML += `<option value="${item.id}" data-desc="${item.desc}" data-data="${item.data}" data-hora="${item.hora}">[${dataFormatada} ${item.hora}] ${item.desc}</option>`;
                }
            });

            if (pendentes === 0 && roteiroArray.length > 0) {
                selectRoteiro.innerHTML = '<option value="">🎉 Todas as atividades do roteiro já foram orçadas!</option>';
            }
        }
    }

    function renderizarRoteiro(data) {
        const listaPendentes = document.getElementById('lista-roteiro');
        const listaConcluidas = document.getElementById('lista-roteiro-concluidas');
        const summaryPendentes = document.getElementById('summary-pendentes');
        const summaryConcluidos = document.getElementById('summary-concluidos');
        
        listaPendentes.innerHTML = '';
        listaConcluidas.innerHTML = '';
        dadosRoteiroCSV = [];
        
        roteiroCache = data || {};
        
        renderizarCalendario();
        renderizarAgendaDoDia();
        atualizarSelectRoteiro();

        if (data && Object.keys(data).length > 0) {
            const roteiroArray = Object.keys(data).map(key => ({ id: key, ...data[key] }));
            roteiroArray.sort((a, b) => new Date(`${a.data}T${a.hora}`) - new Date(`${b.data}T${b.hora}`));

            let qtdConcluidas = 0;
            let qtdPendentes = 0;

            roteiroArray.forEach(item => {
                const isConcluida = !!item.concluido;
                if (isConcluida) qtdConcluidas++; else qtdPendentes++;

                const partesData = item.data.split('-');
                const dataFormatada = `${partesData[2]}/${partesData[1]}/${partesData[0]}`;
                const linkUrl = item.link ? item.link.trim() : '';
                const horaFimTexto = item.horaFim ? ` às ${item.horaFim}` : '';
                const urlGcal = gerarLinkGoogleAgenda(item);
                
                dadosRoteiroCSV.push([dataFormatada, item.hora, item.horaFim || '', item.desc, linkUrl, isConcluida ? "Sim" : "Não"]);

                const div = document.createElement('div');
                div.className = `card-roteiro ${isConcluida ? 'concluido' : ''}`;
                
                let linkHtml = '';
                if (linkUrl) {
                    linkHtml = `<br><a href="${linkUrl}" target="_blank" rel="noopener noreferrer" class="btn-link-roteiro">🔗 Link/Reserva</a>`;
                }
                let navHtml = '';
                if (item.endereco) {
                    navHtml = `&nbsp;<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.endereco)}" target="_blank" rel="noopener noreferrer" class="btn-link-roteiro">🧭</a>`;
                }
                div.innerHTML = `
                    <div style="flex: 1; min-width: 200px; display: flex; align-items: flex-start; gap: 12px;">
                        <input type="checkbox" class="chk-concluir-roteiro" data-id="${item.id}" ${isConcluida ? 'checked' : ''} style="margin-top: 5px; transform: scale(1.3); cursor: pointer;" title="Marcar como concluída">
                        <div>
                            <strong style="color: #2c3e50;">📅 ${dataFormatada} &nbsp; | &nbsp; ⏰ ${item.hora}${horaFimTexto}</strong><br>
                            <span class="titulo-atividade" style="font-size: 1.1rem; display: inline-block; margin-top: 3px;">${item.desc}</span>
                                ${linkHtml}${navHtml}
                        </div>
                    </div>
                    <div class="no-print" style="margin-top: 10px; display: flex; gap: 5px; flex-wrap: wrap;">
                        <a href="${urlGcal}" target="_blank" rel="noopener noreferrer" class="btn-add-gcal" title="Salvar no Google Agenda">📅 Agenda</a>
                        <button class="btn-edit btn-edit-roteiro" data-id="${item.id}">Editar</button>
                        <button class="btn-delete btn-delete-roteiro" data-id="${item.id}">Excluir</button>
                    </div>
                `;

                if (isConcluida) {
                    listaConcluidas.appendChild(div);
                } else {
                    listaPendentes.appendChild(div);
                }
            });

            summaryPendentes.textContent = `📌 Próximas Atividades (${qtdPendentes})`;
            summaryConcluidos.textContent = `✅ Atividades Concluídas (${qtdConcluidas})`;

            if (qtdPendentes === 0) {
                listaPendentes.innerHTML = '<p style="color: #27ae60; font-weight: bold;">🎉 Todas as atividades foram concluídas!</p>';
            }
            if (qtdConcluidas === 0) {
                listaConcluidas.innerHTML = '<p style="color: #7f8c8d; font-style: italic;">Nenhuma atividade concluída ainda.</p>';
            }

            document.querySelectorAll('.chk-concluir-roteiro').forEach(chk => {
                chk.addEventListener('change', (e) => {
                    if (!verificarAutenticado()) {
                        e.target.checked = !e.target.checked;
                        return;
                    }
                    const id = e.target.getAttribute('data-id');
                    update(ref(db, 'roteiro/' + id), { concluido: e.target.checked });
                });
            });

            document.querySelectorAll('.btn-delete-roteiro').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    if (!verificarAutenticado()) return;
                    if(confirm("Excluir esta atividade?")) remove(ref(db, 'roteiro/' + e.target.getAttribute('data-id')));
                });
            });

            document.querySelectorAll('.btn-edit-roteiro').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const id = e.target.getAttribute('data-id');
                    carregarAtividadeParaEdicao(id);
                });
            });
        } else {
            listaPendentes.innerHTML = '<p>Nenhuma atividade cadastrada.</p>';
            listaConcluidas.innerHTML = '<p style="color: #7f8c8d;">Nenhuma atividade cadastrada.</p>';
            summaryPendentes.textContent = `📌 Próximas Atividades (0)`;
            summaryConcluidos.textContent = `✅ Atividades Concluídas (0)`;
        }
    }

    onValue(roteiroRef, (snapshot) => {
        const data = snapshot.val();
        salvarCacheLocal('roteiro', data);
        renderizarRoteiro(data);
    });

    document.getElementById('select-roteiro-orcamento').addEventListener('change', (e) => {
        const id = e.target.value;
        if(id && roteiroCache[id]) {
            document.getElementById('desc-orcamento').value = roteiroCache[id].desc;
            document.getElementById('data-orcamento').value = roteiroCache[id].data;
            document.getElementById('hora-orcamento').value = roteiroCache[id].hora || "00:00";
        }
    });

    document.getElementById('form-roteiro').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!verificarAutenticado()) return;
        const editKey = document.getElementById('edit-id-roteiro').value;
        
        const novaAtividade = {
            data: document.getElementById('data-roteiro').value,
            hora: document.getElementById('hora-roteiro').value,
            horaFim: document.getElementById('hora-fim-roteiro').value.trim(),
            desc: document.getElementById('desc-roteiro').value,
            link: document.getElementById('link-roteiro').value.trim(),
            endereco: document.getElementById('endereco-roteiro').value.trim()
        };

        if (editKey) {
            const descAntiga = roteiroCache[editKey]?.desc?.trim().toLowerCase();

            update(ref(db, 'roteiro/' + editKey), novaAtividade);

            if (orcamentoCache && descAntiga) {
                Object.keys(orcamentoCache).forEach(k => {
                    const itemOrc = orcamentoCache[k];
                    if (itemOrc.desc && itemOrc.desc.trim().toLowerCase() === descAntiga) {
                        update(ref(db, 'orcamento/' + k), {
                            desc: novaAtividade.desc,
                            data: novaAtividade.data,
                            hora: novaAtividade.hora
                        });
                    }
                });
            }

            document.getElementById('btn-salvar-roteiro').textContent = "Adicionar Atividade";
        } else {
            novaAtividade.concluido = false;
            push(roteiroRef, novaAtividade);
        }

        document.getElementById('form-roteiro').reset();
        document.getElementById('edit-id-roteiro').value = '';
    });

    document.getElementById('export-roteiro-csv').addEventListener('click', () => {
        exportarCSV("Roteiro_LaPaz_2027.csv", ["Data", "Hora Início", "Hora Término", "Descrição", "Link / Reserva", "Concluído"], dadosRoteiroCSV);
    });

    function atualizarSaldoDisponivel(totalGastoReal) {
        const textoOrcamento = document.getElementById('total-orcamento')?.innerText || "0.00";
        const totalOrcado = parseFloat(textoOrcamento.replace(',', '.')) || totalReaisOrcamentoAtual || 0;
        
        const saldo = totalOrcado - totalGastoReal;
        const cardSaldo = document.getElementById('card-saldo');
        const labelSaldo = document.getElementById('label-saldo');
        const valorSaldo = document.getElementById('valor-saldo');
        const refOrcamento = document.getElementById('ref-orcamento');

        if (refOrcamento) refOrcamento.innerText = totalOrcado.toFixed(2);
        if (valorSaldo) valorSaldo.innerText = saldo.toFixed(2);

        if (saldo >= 0) {
            if (cardSaldo) cardSaldo.style.background = '#27ae60';
            if (labelSaldo) labelSaldo.innerText = 'Saldo Restante';
        } else {
            if (cardSaldo) cardSaldo.style.background = '#c0392b';
            if (labelSaldo) labelSaldo.innerText = '⚠️ Orçamento Estourado';
        }
    }

    const orcamentoRef = ref(db, 'orcamento');
    let csvOrcamento = [];
    
    function atualizarVisualOrcamento() {
        const tabela = document.getElementById('tabela-orcamento');
        tabela.innerHTML = '';
        let totalReaisGeral = 0;
        let totalReaisPorPessoa = 0;
        csvOrcamento = [];

        if (orcamentoCache && Object.keys(orcamentoCache).length > 0) {
            const orcamentoArray = Object.keys(orcamentoCache).map(key => {
                const item = orcamentoCache[key];
                let horaItem = item.hora || "00:00";
                if (horaItem === "00:00" && roteiroCache) {
                    const ativEncontrada = Object.values(roteiroCache).find(r => r && r.desc && r.desc.trim().toLowerCase() === item.desc.trim().toLowerCase());
                    if (ativEncontrada && ativEncontrada.hora) horaItem = ativEncontrada.hora;
                }
                return {
                    id: key,
                    ...item,
                    hora: horaItem
                };
            });

            orcamentoArray.sort((a, b) => {
                const dtA = a.data ? `${a.data}T${a.hora || '00:00'}` : '1970-01-01T00:00';
                const dtB = b.data ? `${b.data}T${b.hora || '00:00'}` : '1970-01-01T00:00';
                return new Date(dtA) - new Date(dtB);
            });

            orcamentoArray.forEach(d => {
                const valorConvertido = converterParaBRL(d.valor, d.moeda);
                const tipoLabel = d.tipo || "Dividido";
                const membrosLabel = d.dividido || "Todos do grupo";

                let valorIndividual = 0;
                if (tipoLabel === "Dividido") {
                    let numPessoas = totalParticipantesCount;
                    if (membrosLabel !== "Todos do grupo") {
                        const membros = membrosLabel.split(',').filter(m => m.trim().length > 0);
                        numPessoas = membros.length > 0 ? membros.length : 1;
                    }
                    valorIndividual = valorConvertido / numPessoas;
                    totalReaisGeral += valorConvertido;
                } else {
                    valorIndividual = valorConvertido;
                    totalReaisGeral += valorConvertido * totalParticipantesCount;
                }

                totalReaisPorPessoa += valorIndividual;
                
                let dataFormatada = "";
                if (d.data) {
                    const partes = d.data.split('-');
                    dataFormatada = ` (${partes[2]}/${partes[1]}/${partes[0]} às ${d.hora})`;
                }

                csvOrcamento.push([
                    `${d.desc}${dataFormatada}`, 
                    d.moeda, 
                    parseFloat(d.valor).toFixed(2), 
                    `R$ ${valorConvertido.toFixed(2)}`, 
                    `R$ ${valorIndividual.toFixed(2)}`, 
                    tipoLabel, 
                    membrosLabel
                ]);

                const partesD = d.data ? d.data.split('-').reverse().join('/') : 'Data não informada';

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>
                        <strong>${d.desc}</strong><br>
                        <small style="color: #666;">📅 ${partesD} &nbsp;|&nbsp; ⏰ ${d.hora}</small>
                    </td>
                    <td><strong>${d.moeda}</strong> ${parseFloat(d.valor).toFixed(2)}</td>
                    <td style="background-color: #dff9f3;"><strong>R$ ${valorConvertido.toFixed(2)}</strong></td>
                    <td style="background-color: #d5f5e3; color: #1e8449;"><strong>R$ ${valorIndividual.toFixed(2)}</strong></td>
                    <td><span style="font-size: 0.85rem; padding: 3px 8px; border-radius: 12px; background: ${tipoLabel === 'Individual' ? '#f39c12' : '#3498db'}; color: white;">${tipoLabel}</span></td>
                    <td>${membrosLabel}</td>
                    <td class="no-print">
                        <button class="btn-edit btn-edit-tabela-orcamento" data-id="${d.id}">Editar</button>
                        <button class="btn-delete btn-delete-tabela-orcamento" data-id="${d.id}">Excluir</button>
                    </td>
                `;
                tabela.appendChild(tr);
            });

            document.getElementById('total-orcamento').innerText = totalReaisGeral.toFixed(2);
            document.getElementById('total-orcamento-por-pessoa').innerText = totalReaisPorPessoa.toFixed(2);
        } else {
            tabela.innerHTML = '<tr><td colspan="7">Nenhum item orçado até o momento.</td></tr>';
            document.getElementById('total-orcamento').innerText = '0.00';
            document.getElementById('total-orcamento-por-pessoa').innerText = '0.00';
        }
        
        totalReaisOrcamentoAtual = totalReaisGeral;
        const totalGastoAtual = parseFloat(document.getElementById('total-despesa')?.innerText || "0") || 0;
        atualizarSaldoDisponivel(totalGastoAtual);
        dispararCalculoSplitwiseGeral();

        document.querySelectorAll('.btn-delete-tabela-orcamento').forEach(btn => {
            btn.addEventListener('click', (e) => {
                if (!verificarAutenticado()) return;
                if(confirm("Excluir este item do orçamento?")) remove(ref(db, 'orcamento/' + e.target.getAttribute('data-id')));
            });
        });
        document.querySelectorAll('.btn-edit-tabela-orcamento').forEach(btn => {
            btn.addEventListener('click', (e) => {
                if (!verificarAutenticado()) return;
                const id = e.target.getAttribute('data-id');
                const d = orcamentoCache[id];
                
                atualizarSelectRoteiro(id);
                
                document.getElementById('desc-orcamento').value = d.desc;
                document.getElementById('data-orcamento').value = d.data || '';
                document.getElementById('hora-orcamento').value = d.hora || '00:00';
                document.getElementById('moeda-orcamento').value = d.moeda;
                document.getElementById('valor-orcamento').value = d.valor;
                document.getElementById('tipo-custo-orcamento').value = d.tipo || "Dividido";
                
                setTimeout(() => {
                    setarDivisaoSelecionada('divisao-orcamento-container', d.dividido);
                }, 100);
                
                document.getElementById('edit-id-orcamento').value = id;
                document.getElementById('btn-salvar-orcamento').textContent = "Atualizar Orçamento";
                window.scrollTo({ top: document.getElementById('orcamento').offsetTop - 20, behavior: 'smooth' });
            });
        });
    }

    onValue(orcamentoRef, (snapshot) => {
        const data = snapshot.val();
        salvarCacheLocal('orcamento', data);
        orcamentoCache = data || {};
        atualizarVisualOrcamento();
        atualizarSelectRoteiro();
    });

    document.getElementById('form-orcamento').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!verificarAutenticado()) return;
        
        const divisao = obterDivisaoSelecionada('divisao-orcamento-container');
        if(divisao === "Não informado") {
            alert("Por favor, selecione quem participará / dividirá este custo.");
            return;
        }

        const novoItem = {
            desc: document.getElementById('desc-orcamento').value,
            data: document.getElementById('data-orcamento').value,
            hora: document.getElementById('hora-orcamento').value || "00:00",
            moeda: document.getElementById('moeda-orcamento').value,
            valor: document.getElementById('valor-orcamento').value,
            tipo: document.getElementById('tipo-custo-orcamento').value,
            dividido: divisao
        };
        
        const editKey = document.getElementById('edit-id-orcamento').value;
        if (editKey) {
            update(ref(db, 'orcamento/' + editKey), novoItem);
            document.getElementById('btn-salvar-orcamento').textContent = "Adicionar ao Orçamento";
        } else {
            push(orcamentoRef, novoItem);
        }
        
        document.getElementById('form-orcamento').reset();
        document.getElementById('edit-id-orcamento').value = '';
        document.getElementById('hora-orcamento').value = '00:00';
        document.getElementById('select-roteiro-orcamento').value = '';
        setarDivisaoSelecionada('divisao-orcamento-container', '');
        atualizarSelectRoteiro();
    });

    document.getElementById('export-orcamento-csv').addEventListener('click', () => {
        exportarCSV("Orcamento_Planejado_LaPaz.csv", ["Atividade, Data & Hora", "Moeda Original", "Valor Original", "Valor Total em R$", "Valor por Pessoa em R$", "Tipo de Custo", "Participantes / Divisão"], csvOrcamento);
    });

    const despesasRef = ref(db, 'despesas');
    let csvDespesas = [];

    function resetarFormDespesaPadrao() {
        const agora = new Date();
        const dataHoje = agora.toLocaleDateString('sv-SE');
        const horaMin = String(agora.getHours()).padStart(2, '0') + ":" + String(agora.getMinutes()).padStart(2, '0');
        
        const inputData = document.getElementById('data-despesa');
        const inputHora = document.getElementById('hora-despesa');
        if (inputData && !inputData.value) inputData.value = dataHoje;
        if (inputHora && !inputHora.value) inputHora.value = horaMin;
    }
    resetarFormDespesaPadrao();

    function atualizarVisualDespesas() {
        const tabela = document.getElementById('tabela-despesas');
        tabela.innerHTML = '';
        let totalReais = 0;
        csvDespesas = [];

        if (dadosDespesasDB && Object.keys(dadosDespesasDB).length > 0) {
            const despesasArray = Object.keys(dadosDespesasDB).map(key => ({
                id: key,
                ...dadosDespesasDB[key]
            }));

            despesasArray.sort((a, b) => {
                const dtA = a.data ? `${a.data}T${a.hora || '00:00'}` : '1970-01-01T00:00';
                const dtB = b.data ? `${b.data}T${b.hora || '00:00'}` : '1970-01-01T00:00';
                return new Date(dtA) - new Date(dtB);
            });

            despesasArray.forEach(d => {
                const valorConvertido = d.cotacaoLanc ? (d.moeda === 'Bs' ? (parseFloat(d.valor) || 0) * d.cotacaoLanc.bs : d.moeda === 'US$' ? (parseFloat(d.valor) || 0) * d.cotacaoLanc.usd : (parseFloat(d.valor) || 0)) : converterParaBRL(d.valor, d.moeda);
                totalReais += valorConvertido;
                
                const partesD = d.data ? d.data.split('-').reverse().join('/') : 'Data não informada';
                const horaD = d.hora || '00:00';

                csvDespesas.push([
                    d.desc, 
                    partesD,
                    horaD,
                    d.moeda, 
                    parseFloat(d.valor).toFixed(2), 
                    `R$ ${valorConvertido.toFixed(2)}`, 
                    d.pagador, 
                    d.dividido
                ]);

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>
                        <strong>${d.desc}</strong><br>
                        <small style="color: #666;">📅 ${partesD} &nbsp;|&nbsp; ⏰ ${horaD}</small>
                    </td>
                    <td><strong>${d.moeda}</strong> ${parseFloat(d.valor).toFixed(2)}</td>
                    <td style="background-color: #fdebd0;"><strong>R$ ${valorConvertido.toFixed(2)}</strong></td>
                    <td><strong>${d.pagador}</strong></td>
                    <td>${d.dividido}</td>
                    <td class="no-print">
                        <button class="btn-edit btn-edit-tabela-despesas" data-id="${d.id}">Editar</button>
                        <button class="btn-delete btn-delete-tabela-despesas" data-id="${d.id}">Excluir</button>
                    </td>
                `;
                tabela.appendChild(tr);
            });
            document.getElementById('total-despesa').innerText = totalReais.toFixed(2);
        } else {
            tabela.innerHTML = '<tr><td colspan="6">Nenhum registro de gasto real efetuado.</td></tr>';
            document.getElementById('total-despesa').innerText = '0.00';
        }
        
        atualizarSaldoDisponivel(totalReais);
        dispararCalculoSplitwiseGeral();

        document.querySelectorAll('.btn-delete-tabela-despesas').forEach(btn => {
            btn.addEventListener('click', (e) => {
                if (!verificarAutenticado()) return;
                if(confirm("Excluir esta despesa real?")) remove(ref(db, 'despesas/' + e.target.getAttribute('data-id')));
            });
        });
        document.querySelectorAll('.btn-edit-tabela-despesas').forEach(btn => {
            btn.addEventListener('click', (e) => {
                if (!verificarAutenticado()) return;
                const id = e.target.getAttribute('data-id');
                const d = dadosDespesasDB[id];
                document.getElementById('desc-despesa').value = d.desc;
                document.getElementById('data-despesa').value = d.data || '';
                document.getElementById('hora-despesa').value = d.hora || '12:00';
                document.getElementById('moeda-despesa').value = d.moeda;
                document.getElementById('valor-despesa').value = d.valor;
                
                setTimeout(() => {
                    document.getElementById('pagador-despesa').value = d.pagador;
                    setarDivisaoSelecionada('divisao-despesa-container', d.dividido);
                }, 100);

                document.getElementById('edit-id-despesa').value = id;
                document.getElementById('btn-salvar-despesa').textContent = "Atualizar Despesa";
                window.scrollTo({ top: document.getElementById('despesas').offsetTop - 20, behavior: 'smooth' });
            });
        });
    }

    onValue(despesasRef, (snapshot) => {
        const data = snapshot.val();
        salvarCacheLocal('despesas', data);
        dadosDespesasDB = data || {};
        atualizarVisualDespesas();
    });

    document.getElementById('form-despesa').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!verificarAutenticado()) return;

        const divisao = obterDivisaoSelecionada('divisao-despesa-container');
        if(divisao === "Não informado") {
            alert("Por favor, marque com quem essa despesa foi dividida.");
            return;
        }

        const novaDespesa = {
            desc: document.getElementById('desc-despesa').value,
            data: document.getElementById('data-despesa').value,
            hora: document.getElementById('hora-despesa').value || "12:00",
            moeda: document.getElementById('moeda-despesa').value,
            valor: document.getElementById('valor-despesa').value,
            pagador: document.getElementById('pagador-despesa').value,
            itemOrcamento: document.getElementById('vinculo-despesa')?.value || '',
            cotacaoLanc: dadosDespesasDB[document.getElementById('edit-id-despesa').value]?.cotacaoLanc || { bs: parseFloat(document.getElementById('cotacao-bs').value) || 0.85, usd: parseFloat(document.getElementById('cotacao-usd').value) || 5.5 },
            dividido: divisao
        };
        const editKey = document.getElementById('edit-id-despesa').value;
        if (editKey) {
            update(ref(db, 'despesas/' + editKey), novaDespesa);
            document.getElementById('btn-salvar-despesa').textContent = "Adicionar Despesa Real";
        } else {
            push(despesasRef, novaDespesa);
        }
        
        document.getElementById('form-despesa').reset();
        document.getElementById('edit-id-despesa').value = '';
        setarDivisaoSelecionada('divisao-despesa-container', '');
        resetarFormDespesaPadrao();
    });

    document.getElementById('export-despesas-csv').addEventListener('click', () => {
        exportarCSV("Despesas_Reais_LaPaz.csv", ["Descrição", "Data", "Hora", "Moeda Original", "Valor Original", "Valor em R$", "Quem Pagou", "Dividido Com"], csvDespesas);
    });

    // ==========================================
    // CHECKLIST (COM REORDENAÇÃO ⬆️ ⬇️)
    // ==========================================
    const checklistRef = ref(db, 'checklist');

    function moverChecklistItem(id, direcao) {
        if (!verificarAutenticado()) return;
        const cArr = Object.keys(checklistCache).map(k => ({id: k, ...checklistCache[k]}));
        
        // Separa para mover dentro do grupo de pendentes
        const pendentes = cArr.filter(i => !i.concluido).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
        const index = pendentes.findIndex(i => i.id === id);

        if (index === -1) return;

        const targetIndex = direcao === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= pendentes.length) return;

        const itemAtual = pendentes[index];
        const itemTroca = pendentes[targetIndex];

        const ordemAtual = itemAtual.ordem ?? index;
        const ordemTroca = itemTroca.ordem ?? targetIndex;

        // Se forem iguais, cria valores distintos
        let novaOrdemAtual = ordemTroca;
        let novaOrdemTroca = ordemAtual;
        if (novaOrdemAtual === novaOrdemTroca) {
            novaOrdemAtual = direcao === 'up' ? ordemTroca - 1 : ordemTroca + 1;
        }

        update(ref(db, 'checklist/' + itemAtual.id), { ordem: novaOrdemAtual });
        update(ref(db, 'checklist/' + itemTroca.id), { ordem: novaOrdemTroca });
    }

    function renderizarChecklist(data) {
        const listaPendentes = document.getElementById('lista-checklist');
        const listaConcluidos = document.getElementById('lista-checklist-concluidos');
        const sumP = document.getElementById('summary-checklist-pendentes');
        const sumC = document.getElementById('summary-checklist-concluidos');
        
        listaPendentes.innerHTML = '';
        listaConcluidos.innerHTML = '';
        checklistCache = data || {};
        
        if (data && Object.keys(data).length > 0) {
            let qP = 0, qC = 0;
            const cArr = Object.keys(data).map(k => ({id: k, ...data[k]}));

            // Separa e ordena pendentes pela ordem personalizada
            const pendentes = cArr.filter(i => !i.concluido).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
            const concluidos = cArr.filter(i => !!i.concluido).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));

            qP = pendentes.length;
            qC = concluidos.length;

            pendentes.forEach((item, idx) => {
                const div = document.createElement('div');
                div.className = 'checklist-item';
                const detalheHtml = item.detalhe ? `<br><small class="checklist-detalhe">📝 ${item.detalhe}</small>` : '';
                
                const btnSubir = idx > 0 ? `<button class="btn-order btn-move-up" data-id="${item.id}" title="Subir prioridade">⬆️</button>` : '';
                const btnDescer = idx < pendentes.length - 1 ? `<button class="btn-order btn-move-down" data-id="${item.id}" title="Descer prioridade">⬇️</button>` : '';

                div.innerHTML = `
                    <div class="no-print" style="display: flex; flex-direction: column; gap: 3px;">
                        ${btnSubir}
                        ${btnDescer}
                    </div>
                    <input type="checkbox" data-id="${item.id}" class="chk-item-checklist" style="margin-top: 5px; transform: scale(1.3); cursor: pointer;" title="Marcar como concluído">
                    <div style="flex: 1;">
                        <span class="titulo-checklist" style="font-size: 1.05rem; font-weight: 500;">${item.desc}</span>
                        ${detalheHtml}
                    </div>
                    <div class="no-print" style="display: flex; gap: 5px;">
                        <button class="btn-edit btn-edit-checklist" data-id="${item.id}" style="padding: 4px 8px; font-size: 0.8rem;">✏️</button>
                        <button class="btn-delete btn-delete-checklist" data-id="${item.id}" style="padding: 4px 8px; font-size: 0.8rem;">✖</button>
                    </div>
                `;
                listaPendentes.appendChild(div);
            });

            concluidos.forEach((item) => {
                const div = document.createElement('div');
                div.className = 'checklist-item checked';
                const detalheHtml = item.detalhe ? `<br><small class="checklist-detalhe">📝 ${item.detalhe}</small>` : '';

                div.innerHTML = `
                    <input type="checkbox" data-id="${item.id}" class="chk-item-checklist" checked style="margin-top: 5px; transform: scale(1.3); cursor: pointer;" title="Desmarcar">
                    <div style="flex: 1;">
                        <span class="titulo-checklist" style="font-size: 1.05rem; font-weight: 500;">${item.desc}</span>
                        ${detalheHtml}
                    </div>
                    <div class="no-print" style="display: flex; gap: 5px;">
                        <button class="btn-edit btn-edit-checklist" data-id="${item.id}" style="padding: 4px 8px; font-size: 0.8rem;">✏️</button>
                        <button class="btn-delete btn-delete-checklist" data-id="${item.id}" style="padding: 4px 8px; font-size: 0.8rem;">✖</button>
                    </div>
                `;
                listaConcluidos.appendChild(div);
            });

            if (sumP) sumP.textContent = `📌 Itens Pendentes (${qP})`;
            if (sumC) sumC.textContent = `✅ Itens Concluídos (${qC})`;

            if (qP === 0) listaPendentes.innerHTML = '<p style="color: #27ae60; font-weight: bold;">🎉 Tudo pronto e verificado no checklist!</p>';
            if (qC === 0) listaConcluidos.innerHTML = '<p style="color: #7f8c8d; font-style: italic;">Nenhum item concluído ainda.</p>';

            // Eventos dos botões de reordenar
            document.querySelectorAll('.btn-move-up').forEach(b => {
                b.addEventListener('click', (e) => {
                    const id = e.target.getAttribute('data-id');
                    moverChecklistItem(id, 'up');
                });
            });
            document.querySelectorAll('.btn-move-down').forEach(b => {
                b.addEventListener('click', (e) => {
                    const id = e.target.getAttribute('data-id');
                    moverChecklistItem(id, 'down');
                });
            });

            document.querySelectorAll('.chk-item-checklist').forEach(chk => {
                chk.addEventListener('change', (e) => {
                    if (!verificarAutenticado()) {
                        e.target.checked = !e.target.checked;
                        return;
                    }
                    const id = e.target.getAttribute('data-id');
                    const estaConcluindo = e.target.checked;
                    const itemAtual = checklistCache[id];

                    if (estaConcluindo && !itemAtual.detalhe) {
                        const resposta = prompt(`Quer adicionar um detalhe ou observação para "${itemAtual.desc}"?\n(Ex: Marca/modelo, onde comprou, quem levou... Deixe vazio se não quiser):`);
                        if (resposta !== null && resposta.trim() !== "") {
                            update(ref(db, 'checklist/' + id), { concluido: true, detalhe: resposta.trim() });
                            return;
                        }
                    }
                    update(ref(db, 'checklist/' + id), { concluido: estaConcluindo });
                });
            });

            document.querySelectorAll('.btn-delete-checklist').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    if (!verificarAutenticado()) return;
                    if(confirm("Excluir item do checklist?")) remove(ref(db, 'checklist/' + e.target.getAttribute('data-id')));
                });
            });

            document.querySelectorAll('.btn-edit-checklist').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    if (!verificarAutenticado()) return;
                    const id = e.target.getAttribute('data-id');
                    const item = checklistCache[id];
                    document.getElementById('desc-checklist').value = item.desc;
                    document.getElementById('detalhe-checklist').value = item.detalhe || '';
                    document.getElementById('edit-id-checklist').value = id;
                    document.getElementById('btn-salvar-checklist').textContent = "Atualizar Item";
                    window.scrollTo({ top: document.getElementById('checklist').offsetTop - 20, behavior: 'smooth' });
                });
            });
        } else {
            listaPendentes.innerHTML = '<p>Nenhum item adicionado ao checklist.</p>';
            listaConcluidos.innerHTML = '<p style="color: #7f8c8d;">Nenhum item adicionado ao checklist.</p>';
            if (sumP) sumP.textContent = `📌 Itens Pendentes (0)`;
            if (sumC) sumC.textContent = `✅ Itens Concluídos (0)`;
        }
    }

    onValue(checklistRef, (snapshot) => {
        const data = snapshot.val();
        salvarCacheLocal('checklist', data);
        renderizarChecklist(data);
    });

    document.getElementById('form-checklist').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!verificarAutenticado()) return;
        
        const editKey = document.getElementById('edit-id-checklist').value;
        const descTexto = document.getElementById('desc-checklist').value.trim();
        const detalheTexto = document.getElementById('detalhe-checklist').value.trim();

        if (editKey) {
            update(ref(db, 'checklist/' + editKey), {
                desc: descTexto,
                detalhe: detalheTexto
            });
            document.getElementById('btn-salvar-checklist').textContent = "Adicionar Item";
        } else {
            const countAtual = Object.keys(checklistCache).length;
            const novoItem = {
                desc: descTexto,
                detalhe: detalheTexto,
                concluido: false,
                ordem: countAtual + 1
            };
            push(checklistRef, novoItem);
        }

        document.getElementById('form-checklist').reset();
        document.getElementById('edit-id-checklist').value = '';
    });

