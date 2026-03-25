/* 
   BRAND BATTLE: KUMITE EDUCATIVO
   Application Logic (Vanilla JS)
*/

// --- State Management ---
const state = {
    apiKey: localStorage.getItem('brandBattle_apiKey') || '',
    topics: [
        "01. Motivación / Promesa",
        "02. Certificaciones / Validez",
        "03. Visitas / Charlas en vivo",
        "04. Testimonios / Prensa",
        "05. Infraestructura / Bienestar",
        "06. Desafío por tramo corto",
        "07. Salida laboral / Networking",
        "08. Temas actualidad / Futuro",
        "09. Efemérides",
        "10. Vocabulario técnico exp.",
        "11. Podcast / Blog / Newsletter",
        "12. Staff docente",
        "13. Noticias institucionales",
        "14. Oferta académica",
        "15. Pertenencia / Comunidad"
    ],
    brandsData: [] // To store the analysis result for each brand
};

// --- System Prompt for Gemini API ---
const SYSTEM_PROMPT = `
Eres un Brand Planner y Brand Manager senior especializado en el mercado educativo de América Latina.
Analiza la siguiente información extraída de los canales de una institución educativa. 

Tu objetivo es extraer inteligencia de marca y categorizar la intensidad de su comunicación táctica. 
Aplica siempre el Framework de 15 Tópicos con la escala: ALTO, MEDIO, BAJO, AUSENTE.

Devuelve la respuesta ESTRICTAMENTE en el siguiente formato JSON, sin texto adicional (solo el JSON válido):

{
  "storytelling": {
    "uvp": "Propuesta de Valor Principal (resumida)",
    "promesaCentral": "Promesa central de marca",
    "diferenciales": ["Diferencial 1", "Diferencial 2"]
  },
  "tactico": {
    "temasDominantes": ["Tema 1", "Tema 2", "Tema 3"]
  },
  "storydoing": {
    "acciones": "Resumen de acciones reales que respaldan el relato",
    "contradicciones": "Contradicciones entre lo que dice y hace (si no hay, pon 'No se observan contradicciones graves.')"
  },
  "sintesis": {
    "fortalezas": ["Fortaleza 1", "Fortaleza 2", "Fortaleza 3"],
    "debilidades": ["Debilidad 1", "Debilidad 2", "Debilidad 3"],
    "oportunidad": "Oportunidad principal de diferenciación"
  },
  "matriz": {
    "01. Motivación / Promesa": "ALTO|MEDIO|BAJO|AUSENTE",
    "02. Certificaciones / Validez": "ALTO|MEDIO|BAJO|AUSENTE",
    "03. Visitas / Charlas en vivo": "ALTO|MEDIO|BAJO|AUSENTE",
    "04. Testimonios / Prensa": "ALTO|MEDIO|BAJO|AUSENTE",
    "05. Infraestructura / Bienestar": "ALTO|MEDIO|BAJO|AUSENTE",
    "06. Desafío por tramo corto": "ALTO|MEDIO|BAJO|AUSENTE",
    "07. Salida laboral / Networking": "ALTO|MEDIO|BAJO|AUSENTE",
    "08. Temas actualidad / Futuro": "ALTO|MEDIO|BAJO|AUSENTE",
    "09. Efemérides": "ALTO|MEDIO|BAJO|AUSENTE",
    "10. Vocabulario técnico exp.": "ALTO|MEDIO|BAJO|AUSENTE",
    "11. Podcast / Blog / Newsletter": "ALTO|MEDIO|BAJO|AUSENTE",
    "12. Staff docente": "ALTO|MEDIO|BAJO|AUSENTE",
    "13. Noticias institucionales": "ALTO|MEDIO|BAJO|AUSENTE",
    "14. Oferta académica": "ALTO|MEDIO|BAJO|AUSENTE",
    "15. Pertenencia / Comunidad": "ALTO|MEDIO|BAJO|AUSENTE"
  }
}
`;

// --- DOM Elements ---
const DOM = {
    setupOverlay: document.getElementById('setup-overlay'),
    dashboard: document.getElementById('dashboard'),
    setupForm: document.getElementById('setup-form'),
    apiKeyInput: document.getElementById('api-key'),
    loadingState: document.getElementById('loading-state'),
    progressBar: document.getElementById('progress-bar'),
    loadingSubtext: document.getElementById('loading-subtext'),
    resetBtn: document.getElementById('reset-setup-btn'),

    // Dashboard Containers
    strategicGrid: document.getElementById('strategic-grid'),
    synthesisGrid: document.getElementById('synthesis-grid'),
    matrixHeaderRow: document.getElementById('matrix-header-row'),
    matrixBody: document.getElementById('matrix-body'),

    // Custom Modal
    confirmModal: document.getElementById('confirm-modal'),
    confirmAcceptBtn: document.getElementById('confirm-accept-btn'),
    confirmCancelBtn: document.getElementById('confirm-cancel-btn')
};

// --- Initialization ---
function init() {
    if (state.apiKey) DOM.apiKeyInput.value = state.apiKey;
    
    const savedData = localStorage.getItem('brandBattle_data');
    if (savedData) {
        state.brandsData = JSON.parse(savedData);
        showDashboard();
    }

    // Bind events
    DOM.setupForm.addEventListener('submit', handleSetupSubmit);
    DOM.resetBtn.addEventListener('click', (e) => {
        e.preventDefault();
        DOM.confirmModal.classList.remove('hidden');
    });

    DOM.confirmCancelBtn.addEventListener('click', () => {
        DOM.confirmModal.classList.add('hidden');
    });

    DOM.confirmAcceptBtn.addEventListener('click', () => {
        DOM.confirmModal.classList.add('hidden');
        resetDashboard();
    });
}

// --- Data Fetching & API Logic ---

// Fetches the text content of any URL via allorigins CORS proxy and extracts text
async function fetchWebsiteText(url) {
    const proxiesToTry = [
        `/api/scrape?url=${encodeURIComponent(url)}`,
        `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
        `https://api.codetabs.com/v1/proxy?quest=${url}`,
        `https://corsproxy.io/?${encodeURIComponent(url)}`
    ];

    let lastError = null;
    let textHTML = null;

    for (const proxyUrl of proxiesToTry) {
        try {
            console.log(`Intentando conectar mediante proxy: ${proxyUrl}`);
            const response = await fetch(proxyUrl);
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            
            textHTML = await response.text();
            if (textHTML) {
                break; // Mueve al siguiente paso si tuvo éxito
            }
        } catch (e) {
            console.warn(`Falló el proxy ${proxyUrl}:`, e);
            lastError = e;
        }
    }

    if (!textHTML) {
        throw new Error(`Todos los proxies fallaron. Último error: ${lastError?.message || 'No se pudo obtener contenido.'}`);
    }

    try {
        
        const parser = new DOMParser();
        const doc = parser.parseFromString(textHTML, "text/html");
        
        const elementsToRemove = doc.querySelectorAll('script, style, noscript, nav, footer, header, svg, img');
        elementsToRemove.forEach(el => el.remove());
        
        let textContent = doc.body.innerText || "";
        textContent = textContent.replace(/\s+/g, ' ').trim();
        
        if (textContent.length > 25000) {
            textContent = textContent.substring(0, 25000) + "... [Texto truncado por límite]";
        }
        
        return textContent || "Página web estructurada pero sin contenido de texto claro detectado.";
    } catch (e) {
        console.error("Error fetching website:", e);
        throw new Error(`Error scrapeando ${url}: ${e.message}`);
    }
}

async function startBattle(brandsConfig, apiKey) {
    DOM.loadingState.classList.remove('hidden');
    state.brandsData = [];
    let battleErrors = [];
    
    try {
        for (let i = 0; i < brandsConfig.length; i++) {
            const config = brandsConfig[i];
            updateLoadingStatus(`Procesando ${config.name} (${i+1}/${brandsConfig.length})...`, ((i) / brandsConfig.length) * 100);

            // 0. Extract text from URL
            let textData = "";
            try {
                updateLoadingStatus(`Extrayendo datos de ${config.url}...`, ((i + 0.2) / brandsConfig.length) * 100);
                textData = await fetchWebsiteText(config.url);
            } catch (err) {
                 console.error("Scraping Error:", err);
                 battleErrors.push(`${config.name} (Scrape): ${err.message}`);
                 state.brandsData.push({
                     id: `brand-${i}`,
                     name: config.name,
                     isHighlight: i === 0,
                     analysis: generateErrorFallbackConfig(config.name).analysis
                 });
                 continue; // Move to next brand on failure
            }

            // 1. Process via Gemini API using scraped text
             updateLoadingStatus(`Analizando ${config.name} con Gemini...`, ((i + 0.6) / brandsConfig.length) * 100);
             let analysisRecord = null;
             try {
                analysisRecord = await callGeminiAPI(apiKey, textData);
             } catch (err) {
                 console.error("Gemini Error:", err);
                 battleErrors.push(`${config.name} (Gemini): ${err.message}`);
                 analysisRecord = generateErrorFallbackConfig(config.name).analysis;
             }

             // 2. Save to state
             state.brandsData.push({
                 id: `brand-${i}`,
                 name: config.name,
                 isHighlight: i === 0, // Mark the first brand to highlight it
                 analysis: analysisRecord
             });
        }

        updateLoadingStatus("Renderizando Kumite...", 100);
        
        // Save to local storage cache
        localStorage.setItem('brandBattle_data', JSON.stringify(state.brandsData));
        
        // Render
        setTimeout(() => {
            showDashboard();
            DOM.loadingState.classList.add('hidden');
            if (battleErrors.length > 0) {
                alert("Atención: Hubo errores procesando algunas marcas:\n\n" + battleErrors.join("\n"));
            }
        }, 800);

    } catch (error) {
        console.error(error);
        alert(`Ocurrió un error general procesando la batalla: ${error.message}. Revisa la consola para más detalles.`);
        DOM.loadingState.classList.add('hidden');
    }
}

async function callGeminiAPI(apiKey, docText) {
    const modelsToTry = [
        'gemini-2.5-flash',
        'gemini-2.0-flash',
        'gemini-1.5-flash',
        'gemini-pro'
    ];
    
    let errorLog = [];

    for (const model of modelsToTry) {
        try {
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
            
            const requestBody = {
                contents: [{
                    parts: [
                        { text: SYSTEM_PROMPT },
                        { text: "\n\n--- MATERIAL DE LA MARCA PARA ANALIZAR ---\n" + docText }
                    ]
                }],
                generationConfig: {
                    temperature: 0.2, // Low temp for more consistent analytical output
                    responseMimeType: "application/json"
                }
            };

            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(`Gemini API Error (${model}): ${response.status} - ${errorData.error?.message || response.statusText}`);
            }

            const data = await response.json();
            if (!data.candidates || data.candidates.length === 0) {
                throw new Error(`Gemini (${model}) no retornó contenido. Posible bloqueo de seguridad o texto vacío.`);
            }
            const rawContent = data.candidates[0].content.parts[0].text;
            
            // Parse the JSON. Clean up potential markdown formatting block
            let cleanJson = rawContent;
            if (cleanJson.startsWith('```json')) {
                cleanJson = cleanJson.replace(/^```json\n/, '').replace(/\n```$/, '');
            }
            
            try {
                return JSON.parse(cleanJson);
            } catch (e) {
                console.error("Failed to parse Gemini JSON output:", rawContent);
                throw new Error("El formato de respuesta de Gemini no es un JSON válido.");
            }
        } catch (e) {
            console.warn(`El modelo ${model} falló, intentando con el siguiente...`, e);
            errorLog.push(`${model}: ${e.message}`);
            // Si funciona, el for se corta directamente. Si falla el try, continúa al siguiente modelo.
        }
    }
    
    // Si todos fallaron:
    throw new Error(`Todos los modelos fallaron. Detalles: ${errorLog.join(" | ")}`);
}

// --- Event Handlers ---
async function handleSetupSubmit(e) {
    e.preventDefault();
    
    const apiKey = DOM.apiKeyInput.value.trim();
    if (!apiKey) return alert("Por favor, ingresa tu API Key de Gemini.");

    // Save key
    state.apiKey = apiKey;
    localStorage.setItem('brandBattle_apiKey', apiKey);

    // Build configuration array
    const brandsConfig = [];
    for (let i = 0; i <= 4; i++) {
        const nameInput = document.getElementById(`brand-${i}-name`);
        const urlInput = document.getElementById(`brand-${i}-url`);
        
        if (nameInput && nameInput.value && urlInput && urlInput.value) {
            brandsConfig.push({
                name: nameInput.value.trim(),
                url: urlInput.value.trim()
            });
        }
    }

    if (brandsConfig.length === 0) {
        return alert("Por favor, completa al menos una marca para analizar.");
    }

    await startBattle(brandsConfig, apiKey);
}

function resetDashboard() {
    localStorage.removeItem('brandBattle_data');
    state.brandsData = [];
    
    // Hide dashboard, show setup
    DOM.dashboard.classList.add('hidden');
    DOM.setupOverlay.classList.remove('hidden');
    
    // Reset form but keep API key
    DOM.setupForm.reset();
    DOM.apiKeyInput.value = state.apiKey;
    
    // Clear DOM grids so they don't stack on next run
    DOM.strategicGrid.innerHTML = '';
    DOM.synthesisGrid.innerHTML = '';
    DOM.matrixHeaderRow.innerHTML = '<th class="topic-col-header">Tópico Analítico</th>';
    DOM.matrixBody.innerHTML = '';
    
    // Reset loader UI
    updateLoadingStatus("Esperando...", 0);
}


function updateLoadingStatus(text, progressPercentage) {
    DOM.loadingSubtext.textContent = text;
    DOM.progressBar.style.width = `${progressPercentage}%`;
}

// --- Rendering Logic ---

function showDashboard() {
    DOM.setupOverlay.classList.add('hidden');
    DOM.dashboard.classList.remove('hidden');

    renderStrategicGrid();
    renderMatrix();
    renderSynthesisGrid();
}

function renderStrategicGrid() {
    DOM.strategicGrid.innerHTML = '';
    
    state.brandsData.forEach(brand => {
        const data = brand.analysis;
        const html = `
            <div class="brand-card ${brand.isHighlight ? 'highlight' : ''}">
                <div class="card-header">
                    <h3>${brand.isHighlight ? '<i class="fa-solid fa-star"></i> ' : ''}${brand.name}</h3>
                </div>
                
                <div class="metric-group">
                    <span class="metric-label">Propuesta de Valor (Storytelling)</span>
                    <div class="metric-value">${data.storytelling.uvp || 'N/A'}</div>
                </div>

                <div class="metric-group">
                    <span class="metric-label">Story Doing (Acciones)</span>
                    <div class="metric-value">${data.storydoing.acciones || 'N/A'}</div>
                </div>

                <div class="metric-group">
                    <span class="metric-label">Contradicciones detectadas</span>
                    <div class="metric-value ${isContradictionSevere(data.storydoing.contradicciones) ? 'contradiction' : ''}">
                        ${data.storydoing.contradicciones || 'Ninguna grave detectada'}
                    </div>
                </div>
            </div>
        `;
        DOM.strategicGrid.insertAdjacentHTML('beforeend', html);
    });
}

function renderMatrix() {
    // Render Headers
    const headersHTML = state.brandsData.map(brand => 
        `<th class="brand-col-header ${brand.isHighlight ? 'highlight' : ''}">${brand.name}</th>`
    ).join('');
    
    DOM.matrixHeaderRow.innerHTML = `<th class="topic-col-header">Tópico Analítico</th>${headersHTML}`;

    // Render Rows (1 row per topic)
    let bodyHTML = '';
    state.topics.forEach(topic => {
        let rowHTML = `<tr><td class="topic-name">${topic}</td>`;
        
        state.brandsData.forEach(brand => {
            const intensityRaw = brand.analysis.matriz[topic] || "AUSENTE";
            const cleanIntensity = intensityRaw.toUpperCase().trim();
            const classMapping = {
                "ALTO": "alto",
                "MEDIO": "medio",
                "BAJO": "bajo",
                "AUSENTE": "ausente"
            };
            const mappedClass = classMapping[cleanIntensity] || "ausente";

            rowHTML += `
                <td class="intensity-cell">
                    <span class="intensity-pill ${mappedClass}">${cleanIntensity}</span>
                </td>
            `;
        });
        
        rowHTML += '</tr>';
        bodyHTML += rowHTML;
    });

    DOM.matrixBody.innerHTML = bodyHTML;
}

function renderSynthesisGrid() {
    DOM.synthesisGrid.innerHTML = '';
    
    state.brandsData.forEach(brand => {
        const data = brand.analysis.sintesis;
        
        const fortHTML = (data.fortalezas || []).map(f => `<li>${f}</li>`).join('');
        const debHTML = (data.debilidades || []).map(d => `<li>${d}</li>`).join('');

        const html = `
            <div class="brand-card ${brand.isHighlight ? 'highlight' : ''}">
                <div class="card-header">
                    <h3>${brand.name}</h3>
                </div>
                
                <div class="metric-group">
                    <span class="metric-label"><i class="fa-solid fa-arrow-trend-up" style="color:var(--color-alto)"></i> Fortalezas Narrativas</span>
                    <ul class="insights-list">
                        ${fortHTML}
                    </ul>
                </div>

                <div class="metric-group">
                    <span class="metric-label"><i class="fa-solid fa-arrow-trend-down" style="color:var(--color-bajo)"></i> Debilidades / Riesgos</span>
                    <ul class="insights-list weakness">
                        ${debHTML}
                    </ul>
                </div>

                <div class="metric-group">
                    <span class="metric-label"><i class="fa-solid fa-bolt" style="color:var(--accent-primary)"></i> Oportunidad de Ataque</span>
                    <div class="metric-value">
                        ${data.oportunidad || 'N/A'}
                    </div>
                </div>
            </div>
        `;
        DOM.synthesisGrid.insertAdjacentHTML('beforeend', html);
    });
}

// Helper
function isContradictionSevere(text) {
    if (!text) return false;
    const t = text.toLowerCase();
    return !t.includes('no se observan') && !t.includes('no hay contradicciones') && text.length > 5;
}

function generateErrorFallbackConfig(name) {
    return {
        id: "error",
        name: name,
        isHighlight: false,
        analysis: {
            storytelling: { uvp: "Error al cargar documento / Procesar AI", promesaCentral: "-", diferenciales: ["-"] },
            tactico: { temasDominantes: ["-"] },
            storydoing: { acciones: "-", contradicciones: "Error de lectura" },
            sintesis: { fortalezas: ["-"], debilidades: ["-"], oportunidad: "-" },
            matriz: state.topics.reduce((acc, topic) => { acc[topic] = "AUSENTE"; return acc; }, {})
        }
    };
}


// Start App
document.addEventListener('DOMContentLoaded', init);
