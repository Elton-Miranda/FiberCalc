// --- PARÂMETROS TÉCNICOS ---
const DB_SPLITTERS = {
    "90/10": { pass: 0.6, drop: 11.0, color: "Verde", hex: "#2e7d32" },
    "85/15": { pass: 1.1, drop: 9.0, color: "Amarela", hex: "#fbc02d" },
    "80/20": { pass: 1.5, drop: 7.5, color: "Branca", hex: "#9e9e9e" },
    "70/30": { pass: 2.2, drop: 6.0, color: "Azul", hex: "#1976d2" },
    "60/40": { pass: 3.0, drop: 4.5, color: "Vermelha", hex: "#d32f2f" },
    "FINAL": { pass: 0.0, drop: 0.0, color: "Violeta", hex: "#7b1fa2" }
};

const PERDA_1x8 = 10.5;
const PERDA_CONECTOR = 0.25; // Calibrado para realidade de campo
const PERDA_FIBRA_METRO = 0.00025; // 0.25dB/km

function switchTab(btn, tab) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    document.getElementById('tab-' + tab).classList.add('active');
    btn.classList.add('active');
    if(tab === 'expert') gerarInputsExpert();
}

function calcularCampo() {
    let power = parseFloat(document.getElementById('fieldPower').value);
    let dist = parseFloat(document.getElementById('fieldDist').value);
    let perdaCaboVao = (dist * PERDA_FIBRA_METRO); 
    
    // Topologia Cromática de 8 Caixas
    const enlace = ["90/10", "90/10", "90/10", "85/15", "80/20", "70/30", "60/40", "FINAL"];
    const container = document.getElementById('res-field');
    container.innerHTML = '';

    enlace.forEach((tipo, idx) => {
        const dados = DB_SPLITTERS[tipo];
        
        // 1. Entrada na Caixa
        let sinalInterno = power - PERDA_CONECTOR;

        // 2. Sinal para o Assinante (Drop Linha + 1:8 + Saída)
        let sinalCliente = sinalInterno - dados.drop - PERDA_1x8 - PERDA_CONECTOR;

        // 3. Sinal de Saída (Passagem + Saída + Fibra)
        let sinalSaida = null;
        if (tipo !== "FINAL") {
            sinalSaida = sinalInterno - dados.pass - PERDA_CONECTOR - perdaCaboVao;
        }

        renderCard(container, idx + 1, tipo, sinalCliente, power, dados.color, dados.hex);
        if (sinalSaida !== null) power = sinalSaida;
    });
}

function renderCard(container, num, nome, valor, entrada, corNome, corHex) {
    let statusClass = 'status-ok';
    let diag = 'SINAL EXCELENTE';

    if(valor < -23.0) { statusClass = 'status-warn'; diag = 'ATENÇÃO'; }
    if(valor < -25.5) { statusClass = 'status-bad'; diag = 'CRÍTICO'; }
    if(valor > -14.0) { statusClass = 'status-bad'; diag = 'ALTO (PERIGO)'; }

    let html = `
    <div class="card ${statusClass}">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span style="font-weight:bold; color:#455A64">CTOP ${num} <span class="color-tag" style="background:${corHex}">${corNome}</span></span>
            <small style="color:#90A4AE">In: ${entrada.toFixed(2)} dBm</small>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:flex-end;">
            <div>
                <span class="res-label">Sinal Assinante</span><br>
                <span class="res-value" style="color:${corHex}">${valor.toFixed(2)} <small style="font-size:0.8rem">dBm</small></span>
            </div>
            <div style="text-align:right">
                <span class="res-label">Status</span><br>
                <strong style="color:${statusClass === 'status-ok' ? '#2E7D32' : '#C62828'}">${diag}</strong>
            </div>
        </div>
    </div>`;
    container.insertAdjacentHTML('beforeend', html);
}

// --- FUNÇÕES MODO EXPERT ---
function gerarInputsExpert() {
    const size = parseInt(document.getElementById('expertSize').value);
    const container = document.getElementById('expert-splitters-list');
    container.innerHTML = ''; 
    for (let i = 1; i <= size; i++) {
        let isFinal = (i === size);
        container.insertAdjacentHTML('beforeend', `
            <div class="splitter-row">
                <div class="cx-num">${i}</div>
                <select id="sp-${i}" class="input-box" style="flex:1; padding:5px; margin:5px 0;">
                    ${isFinal ? '<option value="FINAL">FINAL (Violeta)</option>' : gerarOptions()}
                </select>
            </div>`);
    }
}

function gerarOptions() {
    return Object.keys(DB_SPLITTERS).filter(k => k !== "FINAL")
        .map(k => `<option value="${k}">${k} (${DB_SPLITTERS[k].color})</option>`).join('');
}

function aplicarSugestao() {
    const size = parseInt(document.getElementById('expertSize').value);
    if(size !== 8) return;
    const p = ["90/10", "90/10", "90/10", "85/15", "80/20", "70/30", "60/40", "FINAL"];
    p.forEach((v, i) => document.getElementById(`sp-${i+1}`).value = v);
}

function calcularExpert() {
    const size = parseInt(document.getElementById('expertSize').value);
    const tipoConn = document.getElementById('expertConn').value;
    const dist = parseFloat(document.getElementById('expertDist').value) || 0;
    let power = parseFloat(document.getElementById('expertPower').value);
    
    let pConn = (tipoConn === 'conector') ? 0.25 : 0.05;
    let pFibra = (dist * PERDA_FIBRA_METRO);
    const container = document.getElementById('res-expert');
    container.innerHTML = '';

    for (let i = 1; i <= size; i++) {
        const spl = document.getElementById(`sp-${i}`).value;
        const d = DB_SPLITTERS[spl];
        let sIn = power - pConn;
        let sCli = sIn - d.drop - PERDA_1x8 - pConn;
        let sOut = (spl !== 'FINAL') ? sIn - d.pass - pConn - pFibra : null;
        renderCard(container, i, spl, sCli, power, d.color, d.hex);
        if (sOut !== null) power = sOut;
    }
}

window.onload = gerarInputsExpert;