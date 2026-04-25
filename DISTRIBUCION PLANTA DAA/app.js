import CONFIG from './config.js';

// Initialize Firebase
let db = null;
try {
    if (window.firebase) {
        firebase.initializeApp(CONFIG.FIREBASE);
        db = firebase.firestore();
    }
} catch (e) {
    console.error("Firebase Initialization Error:", e);
}

// Application State
const state = {
    currentDate: new Date().toISOString().split('T')[0],
    user: null, // Will be set on login
    data: {}, // Stores data for each date: { '2024-04-24': { areaId: { ... } } }
    activeView: 'entry'
};

// DOM Elements
const elements = {
    tableBody: document.getElementById('tableBody'),
    currentDateInput: document.getElementById('currentDate'),
    grandTotal: document.getElementById('grandTotal'),
    navLinks: document.querySelectorAll('.nav-links li'),
    views: document.querySelectorAll('.view'),
    printBtn: document.getElementById('printReport'),
    prevDateBtn: document.getElementById('prevDate'),
    nextDateBtn: document.getElementById('nextDate'),
    syncBtn: document.getElementById('syncStatus')
};

// Initialize Application
function init() {
    elements.currentDateInput.value = state.currentDate;
    loadData();
    setupEventListeners();
    updateSyncStatus(navigator.onLine);
    
    // Check session
    const savedUser = localStorage.getItem('daa_session');
    if (savedUser) {
        state.user = JSON.parse(savedUser);
        handleSuccessfulLogin();
    } else {
        document.getElementById('loginView').style.display = 'flex';
    }
}

// Event Listeners
function setupEventListeners() {
    // Navigation
    elements.navLinks.forEach(link => {
        link.addEventListener('click', () => {
            const view = link.dataset.view;
            switchView(view);
        });
    });

    // Date Changes
    elements.currentDateInput.addEventListener('change', (e) => {
        state.currentDate = e.target.value;
        renderTable();
    });

    elements.prevDateBtn.addEventListener('click', () => changeDate(-1));
    elements.nextDateBtn.addEventListener('click', () => changeDate(1));

    // Actions
    elements.printBtn.addEventListener('click', () => window.print());

    // Report Image Export
    const copyReportImageBtn = document.getElementById('copyReportImage');
    if (copyReportImageBtn) {
        copyReportImageBtn.addEventListener('click', exportSummarizedReportAsImage);
    }
    const saveSettingsBtn = document.getElementById('saveSettings');
    if (saveSettingsBtn) {
        saveSettingsBtn.addEventListener('click', () => {
            state.user.role = document.getElementById('roleSelector').value;
            state.user.name = document.getElementById('userNameInput').value;
            
            // Update UI
            document.getElementById('userName').textContent = state.user.name;
            document.getElementById('userRole').textContent = 
                state.user.role === 'admin' ? 'Administrador' : 
                state.user.role === 'supervisor' ? 'Supervisor' : 'Entrada de Datos';
            
            document.getElementById('userAvatar').textContent = state.user.name.substring(0, 2).toUpperCase();
            
            renderTable();
            switchView('entry');
            showNotification('Configuración guardada correctamente');
        });
    }

    // Online/Offline Status
    window.addEventListener('online', () => updateSyncStatus(true));
    window.addEventListener('offline', () => updateSyncStatus(false));

    // Auth Listeners
    document.getElementById('loginBtn').addEventListener('click', handleLogin);
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    
    // Enter key for login
    document.getElementById('loginPassword').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleLogin();
    });
}

function handleLogin() {
    const userField = document.getElementById('loginUsername').value.toLowerCase().trim();
    const passField = document.getElementById('loginPassword').value;
    const errorMsg = document.getElementById('loginError');

    const userObj = CONFIG.USERS[userField];

    if (userObj && userObj.password === passField) {
        state.user = {
            username: userField,
            name: userObj.name,
            role: userObj.role,
            area: userObj.area
        };
        localStorage.setItem('daa_session', JSON.stringify(state.user));
        errorMsg.style.display = 'none';
        handleSuccessfulLogin();
    } else {
        errorMsg.style.display = 'block';
    }
}

function handleSuccessfulLogin() {
    document.getElementById('loginView').style.display = 'none';
    document.getElementById('userName').textContent = state.user.name;
    document.getElementById('userRole').textContent = state.user.role === 'ADMIN' ? 'Administrador' : state.user.area;
    document.getElementById('userAvatar').textContent = state.user.name.substring(0, 2).toUpperCase();

    // Restrict navigation based on role
    if (state.user.role !== 'ADMIN') {
        document.querySelector('[data-view="report"]').style.display = 'none';
        document.querySelector('[data-view="dashboard"]').style.display = 'none';
        document.querySelector('[data-view="history"]').style.display = 'none';
        document.querySelector('[data-view="settings"]').style.display = 'none';
    } else {
        document.querySelector('[data-view="report"]').style.display = 'flex';
        document.querySelector('[data-view="dashboard"]').style.display = 'flex';
        document.querySelector('[data-view="history"]').style.display = 'flex';
        document.querySelector('[data-view="settings"]').style.display = 'flex';
    }

    switchView('entry');
    renderTable();
}

function handleLogout() {
    state.user = null;
    localStorage.removeItem('daa_session');
    document.getElementById('loginView').style.display = 'flex';
    document.getElementById('loginUsername').value = '';
    document.getElementById('loginPassword').value = '';
}

function changeDate(days) {
    const date = new Date(state.currentDate);
    date.setDate(date.getDate() + days);
    state.currentDate = date.toISOString().split('T')[0];
    elements.currentDateInput.value = state.currentDate;
    renderTable();
}

function switchView(viewId) {
    elements.views.forEach(v => v.classList.remove('active'));
    elements.navLinks.forEach(l => l.classList.remove('active'));

    document.getElementById(`${viewId}View`).classList.add('active');
    document.querySelector(`[data-view="${viewId}"]`).classList.add('active');
    
    if (viewId === 'dashboard') {
        renderDashboard();
    } else if (viewId === 'report') {
        renderSummaryTable();
    } else if (viewId === 'history') {
        renderHistory();
    }
}

// Data Management
async function loadData() {
    // Local Load First
    const saved = localStorage.getItem('daa_personnel_data');
    if (saved) {
        state.data = JSON.parse(saved);
        if (state.user) renderTable();
    }
    
    // Cloud Load
    if (db) {
        try {
            const doc = await db.collection('daa_data').doc('personnel').get();
            if (doc.exists) {
                const cloudData = doc.data();
                // Merge cloud data with local data (basic merge)
                state.data = { ...state.data, ...cloudData };
                localStorage.setItem('daa_personnel_data', JSON.stringify(state.data));
                if (state.user) {
                    renderTable();
                    if (state.activeView === 'dashboard') renderDashboard();
                    if (state.activeView === 'history') renderHistory();
                }
            }
        } catch(err) {
            console.error('Error loading from Firebase:', err);
        }
    }
}

function saveData() {
    localStorage.setItem('daa_personnel_data', JSON.stringify(state.data));
    syncToFirebase();
}

async function syncToFirebase() {
    if (!db) return;
    try {
        await db.collection('daa_data').doc('personnel').set(state.data);
        updateSyncStatus(true);
    } catch(err) {
        updateSyncStatus(false);
        console.error('Error syncing to Firebase:', err);
    }
}

// Table Rendering
function renderTable() {
    elements.tableBody.innerHTML = '';
    
    // Ensure datalist exists
    if (!document.getElementById('globalProductList')) {
        const datalist = document.createElement('datalist');
        datalist.id = 'globalProductList';
        datalist.innerHTML = CONFIG.PRODUCTS.map(p => `<option value="${p}"></option>`).join('');
        document.body.appendChild(datalist);
    }

    let grandTotal = 0;

    Object.entries(CONFIG.CATEGORIES).forEach(([key, cat]) => {
        // Area filtering logic
        if (state.user && state.user.role !== 'ADMIN' && state.user.area !== cat.name) {
            return; // Skip this category entirely for non-admins not assigned to it
        }

        cat.areas.forEach((area, index) => {
            const areaId = `${cat.name}_${area}`.replace(/\s+/g, '_');
            const rowData = state.data[state.currentDate]?.[areaId] || {
                product: CONFIG.PRODUCTS[0],
                pelado: 0,
                corte: 0,
                jornal: 0,
                nuevos: 0,
                faltas: 0
            };

            const total = parseInt(rowData.pelado || 0) + parseInt(rowData.corte || 0) + parseInt(rowData.jornal || 0) + parseInt(rowData.nuevos || 0);
            grandTotal += total;

            const tr = document.createElement('tr');
            tr.dataset.category = cat.name;
            
            // Lock logic for Data Entry
            const isLocked = state.user.role === CONFIG.ROLES.DATA_ENTRY && total > 0;

            tr.innerHTML = `
                <td>${index === 0 ? `<span class="cat-badge" style="background:${cat.color}">${cat.name}</span>` : ''}</td>
                <td>${area}</td>
                <td>
                    <input type="text" list="globalProductList" class="table-input" data-field="product" data-area="${areaId}" value="${rowData.product || ''}" placeholder="Producto" ${isLocked ? 'readonly' : ''} style="text-transform: uppercase;">
                </td>
                <td><input type="number" class="table-input" value="${rowData.pelado}" data-field="pelado" data-area="${areaId}" ${isLocked ? 'readonly' : ''}></td>
                <td><input type="number" class="table-input" value="${rowData.corte}" data-field="corte" data-area="${areaId}" ${isLocked ? 'readonly' : ''}></td>
                <td><input type="number" class="table-input" value="${rowData.jornal}" data-field="jornal" data-area="${areaId}" ${isLocked ? 'readonly' : ''}></td>
                <td><input type="number" class="table-input" value="${rowData.nuevos}" data-field="nuevos" data-area="${areaId}" ${isLocked ? 'readonly' : ''}></td>
                <td><input type="number" class="table-input" value="${rowData.faltas}" data-field="faltas" data-area="${areaId}" ${isLocked ? 'readonly' : ''}></td>
                <td class="total-cell">${total}</td>
            `;

            elements.tableBody.appendChild(tr);
        });

        // Add Category Subtotal Row
        const subtotal = calculateCategorySubtotal(cat.name);
        const subRow = document.createElement('tr');
        subRow.className = 'subtotal-row';
        subRow.style.background = 'rgba(0,0,0,0.02)';
        subRow.innerHTML = `
            <td colspan="7" style="text-align:right; font-weight:600; padding-right:20px;">Subtotal ${cat.name}</td>
            <td style="font-weight:700;">${subtotal}</td>
        `;
        elements.tableBody.appendChild(subRow);
    });

    elements.grandTotal.textContent = grandTotal;
    attachInputListeners();
}

function calculateCategorySubtotal(catName) {
    const dayData = state.data[state.currentDate] || {};
    let sub = 0;
    Object.keys(dayData).forEach(id => {
        if (id.startsWith(catName.replace(/\s+/g, '_'))) {
            const d = dayData[id];
            sub += (parseInt(d.pelado || 0) + parseInt(d.corte || 0) + parseInt(d.jornal || 0) + parseInt(d.nuevos || 0));
        }
    });
    return sub;
}

function attachInputListeners() {
    const inputs = elements.tableBody.querySelectorAll('input, select');
    inputs.forEach(input => {
        input.addEventListener('change', (e) => {
            const { field, area } = e.target.dataset;
            const value = e.target.value;

            if (!state.data[state.currentDate]) state.data[state.currentDate] = {};
            if (!state.data[state.currentDate][area]) {
                state.data[state.currentDate][area] = { product: CONFIG.PRODUCTS[0], pelado: 0, corte: 0, jornal: 0, nuevos: 0, faltas: 0 };
            }

            let finalValue = e.target.type === 'number' ? parseInt(value || 0) : value;
            if (field === 'product' && finalValue) {
                finalValue = finalValue.toUpperCase();
                e.target.value = finalValue; // Update input visually
            }
            state.data[state.currentDate][area][field] = finalValue;
            
            // Record Metadata
            if (!state.data[state.currentDate]._meta) {
                state.data[state.currentDate]._meta = {};
            }
            const tr = e.target.closest('tr');
            if (tr && tr.dataset.category) {
                state.data[state.currentDate]._meta[tr.dataset.category] = {
                    timestamp: new Date().toISOString(),
                    user: state.user.username
                };
            }
            
            saveData();
            renderTable(); // Re-render to update totals and locks
        });
    });
}

// Summarized Report Logic
function renderSummaryTable() {
    const tableBody = document.getElementById('summaryTableBody');
    const dayNameDisplay = document.getElementById('reportDayName');
    tableBody.innerHTML = '';

    const date = new Date(state.currentDate + 'T00:00:00');
    const days = ['DOMINGO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'];
    dayNameDisplay.textContent = days[date.getDay()];
    document.getElementById('reportDateValue').textContent = state.currentDate.split('-').reverse().join('/');

    let grandTotal = 0;

    Object.entries(CONFIG.CATEGORIES).forEach(([key, cat]) => {
        const catName = cat.name;
        const areas = cat.areas;
        const dayData = state.data[state.currentDate] || {};

        // Calcular subtotal de la categoría completa primero
        const catSubtotal = calculateCategorySubtotal(catName);

        areas.forEach((area, index) => {
            const areaId = `${catName}_${area}`.replace(/\s+/g, '_');
            const rowData = dayData[areaId] || { product: '-', pelado: 0, corte: 0, jornal: 0, nuevos: 0, faltas: 0 };
            const areaTotal = parseInt(rowData.pelado||0) + parseInt(rowData.corte||0) + parseInt(rowData.jornal||0) + parseInt(rowData.nuevos||0);
            grandTotal += areaTotal;

            const tr = document.createElement('tr');
            tr.classList.add(area.toUpperCase().includes('EMPLEADO') ? 'row-empleados' : `row-${key.toLowerCase()}`);

            let html = '';

            if (index === 0) {
                // Celda de categoría: fondo de color, texto negro en negrita
                const catColors = {
                    PRODUCCION: '#92d050',
                    CALIDAD: '#00b0f0',
                    OPERACIONES: '#00b050',
                    MANTENIMIENTO: '#4472c4',
                    GESTION_HUMANA: '#ffc000'
                };
                const bgColor = catColors[key] || '#cccccc';
                html += `<td rowspan="${areas.length}" style="background:${bgColor}; color:#000; font-weight:900; text-align:center; vertical-align:middle; border:2px solid #000; padding:4px; font-size:0.7rem; line-height:1.2; word-break:break-word;">${catName}</td>`;
                // Celda de subtotal de categoría
                html += `<td rowspan="${areas.length}" style="background:#d9d9d9; font-weight:900; text-align:center; vertical-align:middle; border:2px solid #000; font-size:1rem;">${catSubtotal > 0 ? catSubtotal : '-'}</td>`;
            }

            html += `<td style="border:1px solid #000; padding:6px 8px;">${area}</td>`;
            html += `<td style="border:1px solid #000; padding:6px 8px;">${rowData.product || '-'}</td>`;
            html += `<td style="border:1px solid #000; padding:6px 8px; text-align:center;">${rowData.nuevos || 0}</td>`;
            html += `<td style="border:1px solid #000; padding:6px 8px; text-align:center; font-weight:700;">${areaTotal > 0 ? areaTotal : '-'}</td>`;

            tr.innerHTML = html;
            tableBody.appendChild(tr);
        });
    });

    document.getElementById('summaryGrandTotal1').textContent = grandTotal;
    document.getElementById('summaryGrandTotal2').textContent = grandTotal;
}


async function exportSummarizedReportAsImage() {
    const container = document.getElementById('summarizedReportContainer');
    const btn = document.getElementById('copyReportImage');
    const originalText = btn.innerHTML;
    
    btn.innerHTML = '<i data-lucide="loader"></i> Generando...';
    lucide.createIcons();

    try {
        // Clonar el contenedor para renderizarlo sin restricciones de ancho
        const clone = container.cloneNode(true);
        clone.style.cssText = `
            position: fixed;
            top: -9999px;
            left: -9999px;
            width: auto;
            min-width: 800px;
            max-width: none;
            padding: 40px;
            background: white;
            color: black;
            font-family: 'Outfit', 'Segoe UI', Tahoma, sans-serif;
            z-index: -1;
            overflow: visible;
        `;

        // Asegurarse que la tabla no tenga overflow ni recortes
        const table = clone.querySelector('#summaryTable');
        if (table) {
            table.style.width = 'auto';
            table.style.tableLayout = 'auto';
            table.style.borderCollapse = 'collapse';
            table.querySelectorAll('td, th').forEach(cell => {
                cell.style.whiteSpace = 'nowrap';
                cell.style.overflow = 'visible';
            });
        }

        document.body.appendChild(clone);

        const canvas = await html2canvas(clone, {
            backgroundColor: '#ffffff',
            scale: 2,
            logging: false,
            useCORS: true,
            scrollX: 0,
            scrollY: 0,
            width: clone.scrollWidth,
            height: clone.scrollHeight,
            windowWidth: clone.scrollWidth,
            windowHeight: clone.scrollHeight
        });

        document.body.removeChild(clone);

        canvas.toBlob(async (blob) => {
            const item = new ClipboardItem({ "image/png": blob });
            await navigator.clipboard.write([item]);
            
            btn.innerHTML = '<i data-lucide="check"></i> ¡Copiado!';
            btn.classList.add('btn-success');
            lucide.createIcons();

            setTimeout(() => {
                btn.innerHTML = originalText;
                btn.classList.remove('btn-success');
                lucide.createIcons();
            }, 2000);
        });
    } catch (err) {
        console.error('Export failed:', err);
        btn.innerHTML = '<i data-lucide="x"></i> Error';
        lucide.createIcons();
        setTimeout(() => { btn.innerHTML = originalText; lucide.createIcons(); }, 2000);
    }
}

// Dashboard Logic
let historyChart = null;

function renderDashboard() {
    const ctx = document.getElementById('historyChart').getContext('2d');
    
    // Process last 7 days of data
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        last7Days.push(d.toISOString().split('T')[0]);
    }

    // Process last 7 days of data by category
    const datasets = Object.entries(CONFIG.CATEGORIES).map(([key, cat]) => {
        const catId = cat.name.replace(/\s+/g, '_');
        const data = last7Days.map(date => {
            const dayData = state.data[date] || {};
            let sub = 0;
            Object.keys(dayData).forEach(id => {
                if (id.startsWith(catId)) {
                    const d = dayData[id];
                    sub += (parseInt(d.pelado || 0) + parseInt(d.corte || 0) + parseInt(d.jornal || 0) + parseInt(d.nuevos || 0));
                }
            });
            return sub;
        });

        return {
            label: cat.name,
            data: data,
            backgroundColor: cat.color,
            borderColor: cat.color,
            borderWidth: 1
        };
    });

    const totalLastDay = datasets.reduce((acc, ds) => acc + ds.data[6], 0);

    if (historyChart) historyChart.destroy();

    historyChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: last7Days.map(d => d.split('-').slice(1).join('/')),
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { 
                    display: true,
                    position: 'bottom',
                    labels: { color: getComputedStyle(document.body).getPropertyValue('--text-main') }
                }
            },
            scales: {
                y: { 
                    stacked: true,
                    beginAtZero: true, 
                    grid: { color: 'rgba(0,0,0,0.05)' } 
                },
                x: { 
                    stacked: true,
                    grid: { display: false } 
                }
            }
        }
    });

    // Calculate Attendance and Variation
    const totalToday = totalLastDay;
    const totalYesterday = datasets.reduce((acc, ds) => acc + ds.data[5], 0);
    
    // Variation % vs Yesterday
    let variationHtml = '';
    if (totalYesterday > 0) {
        const diff = totalToday - totalYesterday;
        const variation = (diff / totalYesterday) * 100;
        const isUp = variation >= 0;
        variationHtml = `
            <div class="trend ${isUp ? 'up' : 'down'}">
                <i data-lucide="${isUp ? 'trending-up' : 'trending-down'}"></i> 
                ${isUp ? '+' : ''}${variation.toFixed(1)}% 
                <span style="margin-left:5px; opacity:0.8; font-size:0.8em">
                    (${isUp ? '+' : ''}${diff} personas)
                </span>
            </div>
        `;
    } else {
        variationHtml = `<div class="trend">Sin datos previos</div>`;
    }

    // Attendance % (Present vs Absent)
    const dayDataToday = state.data[state.currentDate] || {};
    let totalAbsentToday = 0;
    let totalNuevosToday = 0;
    Object.keys(dayDataToday).forEach(key => {
        if (key !== '_meta') {
            const d = dayDataToday[key];
            totalAbsentToday += parseInt(d.faltas || 0);
            totalNuevosToday += parseInt(d.nuevos || 0);
        }
    });
    
    const attendancePct = (totalToday + totalAbsentToday) > 0 
        ? ((totalToday / (totalToday + totalAbsentToday)) * 100).toFixed(1)
        : 0;

    document.getElementById('totalValue').textContent = totalToday;
    document.getElementById('totalNuevos').textContent = totalNuevosToday;
    document.getElementById('totalFaltas').textContent = totalAbsentToday;
    
    // Update Attendance Card
    const attendanceCard = document.getElementById('attendanceValue').parentElement;
    document.getElementById('attendanceValue').textContent = `${attendancePct}%`;
    
    // Update variation display
    const existingTrend = attendanceCard.querySelector('.trend');
    if (existingTrend) existingTrend.remove();
    attendanceCard.insertAdjacentHTML('beforeend', variationHtml);
    
    // Render Registration Status List
    const statusList = document.getElementById('registrationStatusList');
    if (statusList) {
        statusList.innerHTML = '';
        const meta = state.data[state.currentDate]?._meta || {};
        
        Object.entries(CONFIG.CATEGORIES).forEach(([key, cat]) => {
            const status = meta[cat.name];
            const li = document.createElement('li');
            li.style.cssText = `padding: 10px; background: rgba(0,0,0,0.02); border-radius: 8px; border-left: 4px solid ${cat.color}; display: flex; flex-direction: column;`;
            
            if (status) {
                const time = new Date(status.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                li.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <strong style="font-size: 0.9rem;">${cat.name}</strong>
                        <span style="color: var(--success); font-size: 0.8rem; font-weight:600;">Registrado <i data-lucide="check-circle-2" style="width:14px; height:14px; vertical-align:middle; display:inline-block;"></i></span>
                    </div>
                    <div style="font-size: 0.75rem; opacity: 0.7; margin-top: 4px;">Por ${status.user} a las ${time}</div>
                `;
            } else {
                li.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <strong style="font-size: 0.9rem;">${cat.name}</strong>
                        <span style="color: var(--danger); font-size: 0.8rem; font-weight:600;">Pendiente <i data-lucide="x-circle" style="width:14px; height:14px; vertical-align:middle; display:inline-block;"></i></span>
                    </div>
                    <div style="font-size: 0.75rem; opacity: 0.7; margin-top: 4px;">Sin registro hoy</div>
                `;
            }
            statusList.appendChild(li);
        });
    }
    
    lucide.createIcons();
}

function updateSyncStatus(online) {
    if (online) {
        elements.syncBtn.classList.remove('offline');
        elements.syncBtn.classList.add('online');
        elements.syncBtn.innerHTML = '<i data-lucide="cloud"></i> <span>Online</span>';
    } else {
        elements.syncBtn.classList.add('offline');
        elements.syncBtn.classList.remove('online');
        elements.syncBtn.innerHTML = '<i data-lucide="cloud-off"></i> <span>Offline</span>';
    }
    lucide.createIcons();
}

function showNotification(message) {
    const host = document.getElementById('notificationHost');
    const toast = document.createElement('div');
    toast.className = 'glass toast';
    toast.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        padding: 15px 25px;
        background: var(--accent);
        color: white;
        border-radius: 12px;
        animation: slideUp 0.3s ease-out;
        z-index: 1000;
        box-shadow: 0 10px 30px rgba(0,0,0,0.2);
    `;
    toast.textContent = message;
    host.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// History View Logic
function renderHistory() {
    const tbody = document.getElementById('historyTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    const dates = Object.keys(state.data).sort((a, b) => new Date(b) - new Date(a));
    
    dates.forEach(date => {
        const dayData = state.data[date];
        const meta = dayData._meta || {};
        
        let total = 0, nuevos = 0, faltas = 0;
        let registeredAreas = Object.keys(meta).length;
        let totalAreas = Object.keys(CONFIG.CATEGORIES).length;
        
        Object.keys(dayData).forEach(key => {
            if (key !== '_meta') {
                total += (parseInt(dayData[key].pelado || 0) + parseInt(dayData[key].corte || 0) + parseInt(dayData[key].jornal || 0) + parseInt(dayData[key].nuevos || 0));
                nuevos += parseInt(dayData[key].nuevos || 0);
                faltas += parseInt(dayData[key].faltas || 0);
            }
        });
        
        const isComplete = registeredAreas === totalAreas;
        const statusHtml = isComplete 
            ? `<span style="color: var(--success); font-weight:600;"><i data-lucide="check-circle-2" style="width:16px; height:16px; vertical-align:middle;"></i> Completo</span>`
            : `<span style="color: var(--warning); font-weight:600;"><i data-lucide="alert-circle" style="width:16px; height:16px; vertical-align:middle;"></i> Parcial (${registeredAreas}/${totalAreas})</span>`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="font-weight: 600;">${date.split('-').reverse().join('/')}</td>
            <td>${statusHtml}</td>
            <td style="text-align: center; font-weight: 700;">${total}</td>
            <td style="text-align: center;">${nuevos}</td>
            <td style="text-align: center;">${faltas}</td>
            <td style="text-align: center;">
                <button class="btn btn-primary btn-sm view-date-btn" data-date="${date}" style="padding: 5px 10px; font-size: 0.8rem;">
                    <i data-lucide="eye" style="width: 14px; height: 14px; vertical-align: middle;"></i> Ver
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
    
    // Attach event listeners to "Ver" buttons
    document.querySelectorAll('.view-date-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const date = e.currentTarget.dataset.date;
            state.currentDate = date;
            elements.currentDateInput.value = date;
            switchView('entry');
            renderTable();
        });
    });
    
    lucide.createIcons();
}

document.getElementById('exportAllCsv')?.addEventListener('click', () => {
    let csv = 'FECHA,AREA,PRODUCTO,PELADO,CORTE,JORNAL,NUEVOS,FALTAS,TOTAL\n';
    
    Object.keys(state.data).sort((a,b) => new Date(b) - new Date(a)).forEach(date => {
        const dayData = state.data[date];
        Object.keys(dayData).forEach(areaId => {
            if (areaId === '_meta') return;
            const d = dayData[areaId];
            const total = (parseInt(d.pelado||0) + parseInt(d.corte||0) + parseInt(d.jornal||0) + parseInt(d.nuevos||0));
            csv += `${date},${areaId.replace(/_/g, ' ')},${d.product || '-'},${d.pelado||0},${d.corte||0},${d.jornal||0},${d.nuevos||0},${d.faltas||0},${total}\n`;
        });
    });
    
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `Historico_DAA_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
});

// Start the app
init();
