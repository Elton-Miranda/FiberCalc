// --- DADOS TÉCNICOS ---
const DB_SPLITTERS = {
    "95/05": { pass: 0.4, drop: 14.5 },
    "90/10": { pass: 0.6, drop: 11.0 }, 
    "85/15": { pass: 1.1, drop: 9.0 },  
    "80/20": { pass: 1.5, drop: 7.5 },  
    "75/25": { pass: 1.9, drop: 6.8 },
    "70/30": { pass: 2.2, drop: 6.0 },  
    "60/40": { pass: 3.0, drop: 4.5 },  
    "50/50": { pass: 3.7, drop: 3.7 },
    "FINAL": { pass: 0.0, drop: 0.0 } 
};

const PERDA_1x8 = 10.5; // Splitter de atendimento
const PERDA_FIBRA_METRO = 0.00025; // (0.25 dB / 1000m)

// --- FUNÇÕES DE INTERFACE ---

function switchTab(tab) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    
    document.getElementById('tab-' + tab).classList.add('active');
    // Como a função é chamada pelo onclick no HTML, 'event' é global
    if (event) event.currentTarget.classList.add('active');

    if(tab === 'expert') gerarInputsExpert();
}

// --- LÓGICA DO MODO EXPERT ---

function gerarInputsExpert() {
    const size = parseInt(document.getElementById('expertSize').value);
    const container = document.getElementById('expert-splitters-list');
    container.innerHTML = ''; 

    for (let i = 1; i <= size; i++) {
        let isFinal = (i === size);
        let html = `
        <div class="splitter-row">
            <div class="cx-num">${i}</div>
            <select class="splitter-select" id="sp-${i}">
                ${isFinal ? '<option value="FINAL">FIM DE REDE (Sem Tap)</option>' : gerarOptionsSplitter()}
            </select>
        </div>`;
        container.insertAdjacentHTML('beforeend', html);
    }
    document.getElementById('help-text').style.display = 'none';
}

function gerarOptionsSplitter() {
    let opts = '';
    for (let key in DB_SPLITTERS) {
        if (key !== 'FINAL') opts += `<option value="${key}">${key}</option>`;
    }
    return opts;
}

function aplicarSugestao() {
    const size = parseInt(document.getElementById('expertSize').value);
    const helpBox = document.getElementById('help-text');
    
    let padrao = [];
    let texto = "";

    if (size === 4) {
        padrao = ["70/30", "60/40", "50/50", "FINAL"];
        texto = "<strong>Rede Curta (4 cx):</strong> Desbalanceamento agressivo (70/30) para garantir sinal forte até o fim.";
    } else if (size === 8) {
        padrao = ["90/10", "90/10", "90/10", "85/15", "80/20", "70/30", "60/40", "FINAL"];
        texto = "<strong>Rede Padrão (8 cx):</strong> Configuração calibrada para manter saídas entre -19 e -24dBm.";
    } else if (size === 16) {
        padrao = ["95/05", "95/05", "95/05", "95/05", "90/10", "90/10", "90/10", "90/10", "85/15", "85/15", "80/20", "80/20", "70/30", "70/30", "60/40", "FINAL"];
        texto = "<strong>Rede Longa (16 cx):</strong> Obrigatório 95/05 no início para percorrer as 16 caixas.";
    }

    for (let i = 0; i < size; i++) {
        let el = document.getElementById(`sp-${i+1}`);
        if(el) el.value = padrao[i];
    }

    helpBox.innerHTML = texto;
    helpBox.style.display = "block";
}

// --- CÁLCULO GERAL (ENGINE) ---

function calcularExpert() {
    const size = parseInt(document.getElementById('expertSize').value);
    const tipoConn = document.getElementById('expertConn').value;
    const distMetros = parseFloat(document.getElementById('expertDist').value) || 0;
    let power = parseFloat(document.getElementById('expertPower').value);
    
    let perdaEntradaCx = (tipoConn === 'conector') ? 0.45 : 0.05;
    let perdaSaidaCx = (tipoConn === 'conector') ? 0.45 : 0.05;
    let perdaCabo = (distMetros * PERDA_FIBRA_METRO);

    const container = document.getElementById('res-expert');
    container.innerHTML = '';

    for (let i = 1; i <= size; i++) {
        const splKey = document.getElementById(`sp-${i}`).value;
        const dadosSplitter = DB_SPLITTERS[splKey];

        // 1. Sinal entra na caixa
        let sinalInterno = power - perdaEntradaCx;

        let sinalCliente = -99;
        let sinalSaidaProx = -99;

        if (splKey === 'FINAL') {
            // Fim de Linha
            sinalCliente = sinalInterno - PERDA_1x8 - perdaSaidaCx;
            sinalSaidaProx = null;
        } else {
            // Caixa de Passagem
            sinalCliente = sinalInterno - dadosSplitter.drop - PERDA_1x8 - perdaSaidaCx;
            sinalSaidaProx = sinalInterno - dadosSplitter.pass - perdaSaidaCx;
            
            // Aplica a perda do cabo até a próxima caixa
            sinalSaidaProx = sinalSaidaProx - perdaCabo; 
        }

        renderCard(container, i, splKey, sinalCliente, power);

        if (sinalSaidaProx !== null) power = sinalSaidaProx;
    }
}

function calcularCampo() {
    let power = parseFloat(document.getElementById('fieldPower').value);
    let dist = parseFloat(document.getElementById('fieldDist').value);
    let perdaCabo = (dist * PERDA_FIBRA_METRO); 
    
    const redeCampo = [
        {r:"90/10", p:0.6, d:11.0}, {r:"90/10", p:0.6, d:11.0}, {r:"90/10", p:0.6, d:11.0},
        {r:"85/15", p:1.1, d:9.0}, {r:"80/20", p:1.5, d:7.5}, {r:"70/30", p:2.2, d:6.0},
        {r:"60/40", p:3.0, d:4.5}, {r:"FINAL", p:0, d:0, fim:true}
    ];

    const container = document.getElementById('res-field');
    container.innerHTML = '';

    redeCampo.forEach((cx, idx) => {
        let sinalInterno = power - 0.45; // Conector entrada
        let sinalCliente = 0;
        let sinalSaida = 0;

        if(cx.fim) {
            sinalCliente = sinalInterno - 10.5 - 0.45;
            sinalSaida = null;
        } else {
            sinalCliente = sinalInterno - cx.d - 10.5 - 0.45;
            sinalSaida = sinalInterno - cx.p - 0.45 - perdaCabo;
        }

        renderCard(container, idx+1, cx.r, sinalCliente, power);
        if(sinalSaida !== null) power = sinalSaida;
    });
}

// --- RENDERIZAÇÃO ---
function renderCard(container, num, nome, valor, entrada) {
    let status = 'status-ok';
    let txtColor = '#2E7D32';
    let diag = 'OK';

    // LÓGICA DE STATUS (Baseada na sua atualização)
    if(valor < -23.0) { status = 'status-warn'; txtColor = '#E65100'; diag = 'ATENÇÃO'; }
    if(valor < -24.7) { status = 'status-bad'; txtColor = '#C62828'; diag = 'CRÍTICO'; }
    if(valor > -15.0) { status = 'status-bad'; txtColor = '#C62828'; diag = 'ALTO'; }

    let html = `
    <div class="card ${status}">
        <div class="card-row" style="margin-bottom:5px; border-bottom:1px solid #eee; padding-bottom:5px;">
            <span style="font-weight:bold; color:#455A64">CTOP ${num} <small style="background:#eee; padding:2px 5px; border-radius:4px;">${nome}</small></span>
            <span style="font-size:0.7rem; color:#999">Entrada: ${entrada.toFixed(2)}</span>
        </div>
        <div class="card-row">
            <div>
                <span class="res-label">SINAL CLIENTE</span><br>
                <span class="res-value" style="color:${txtColor}">${valor.toFixed(2)}</span>
            </div>
            <div style="text-align:right">
                    <span class="res-label">STATUS</span><br>
                    <strong style="color:${txtColor}">${diag}</strong>
            </div>
        </div>
    </div>`;
    container.insertAdjacentHTML('beforeend', html);
}

// Inicialização
window.onload = function() {
    gerarInputsExpert();
};