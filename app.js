// ===== Main Application Logic - PWA Version =====

// Global State
let currentUser = null;
let currentTab = 'dashboard';
let editingRecordId = null;
let editingUserId = null;
let mapInstance = null;
let mapMarkers = [];
let charts = {};
let deferredPrompt = null;

// Communes list
const COMMUNES = [
    "عين تيموشنت", "شعبة اللحم", "عين الكحيل", "حمام بوحجر", "بوزجار",
    "وادي برقش", "أغلال", "تارقة", "عين الأربعاء", "تامزورة",
    "شنتوف", "سيدي بن عدة", "عقب الليل", "المالح", "سيدي بومدين",
    "وادي الصباح", "أولاد بوجمعة", "عين الطلبة", "العامرية", "حاسي الغلة",
    "الحساسنة", "أولاد كحيل", "بني صاف", "سيدي الصافي", "ولهاصة الغرابة",
    "سيدي أورياش", "الأمير عبد القادر", "المساعيد"
];

// Commune coordinates
const COMMUNE_COORDS = {
    "أغلال": { lat: 35.3167, lng: -1.1000 },
    "تارقة": { lat: 35.4167, lng: -1.2167 },
    "حاسي الغلة": { lat: 35.2333, lng: -1.0167 },
    "بني صاف": { lat: 35.3000, lng: -1.3500 },
    "المساعيد": { lat: 35.5333, lng: -1.4167 },
    "عين تيموشنت": { lat: 35.3000, lng: -1.1333 },
    "حمام بوحجر": { lat: 35.3667, lng: -1.0333 },
    "بوزجار": { lat: 35.4833, lng: -1.1000 },
    "سيدي بومدين": { lat: 35.3500, lng: -1.0500 },
    "العامرية": { lat: 35.5167, lng: -1.2167 },
};

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await initDB();
        await seedData();
        setupEventListeners();
        updateDate();
        populateCommuneSelects();
        setupPWA();
        setupNetworkListeners();

        const remembered = localStorage.getItem('rememberedUser');
        if (remembered) {
            document.getElementById('username').value = remembered;
        }

        // Check for URL params (deep linking)
        handleDeepLink();
    } catch (error) {
        console.error('Initialization error:', error);
        showToast('error', 'خطأ في تهيئة التطبيق');
    }
});

function setupEventListeners() {
    document.getElementById('login-form').addEventListener('submit', handleLogin);

    document.querySelectorAll('.sidebar-nav li').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            switchTab(item.dataset.tab);
        });
    });

    document.getElementById('sidebar-toggle').addEventListener('click', toggleSidebar);
    document.getElementById('select-all').addEventListener('change', toggleSelectAll);
    document.getElementById('global-search').addEventListener('keyup', handleGlobalSearch);

    // Close sidebar on mobile when clicking outside
    document.addEventListener('click', (e) => {
        const sidebar = document.getElementById('sidebar');
        const toggle = document.getElementById('sidebar-toggle');
        if (window.innerWidth <= 768 && 
            sidebar.classList.contains('open') &&
            !sidebar.contains(e.target) && 
            !toggle.contains(e.target)) {
            sidebar.classList.remove('open');
        }
    });
}

// ===== PWA SETUP =====
function setupPWA() {
    // Register service worker
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js')
            .then((registration) => {
                console.log('SW registered:', registration.scope);

                // Check for updates every hour
                setInterval(() => registration.update(), 60 * 60 * 1000);

                // Listen for updates
                registration.addEventListener('updatefound', () => {
                    const newWorker = registration.installing;
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            showToast('info', 'تحديث جديد متاح! أعد تحميل الصفحة.');
                        }
                    });
                });
            })
            .catch((error) => console.log('SW registration failed:', error));
    }

    // Handle install prompt
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;

        // Show install button after delay
        setTimeout(() => {
            if (!window.matchMedia('(display-mode: standalone)').matches) {
                const banner = document.getElementById('pwa-install-banner');
                const loginBtn = document.getElementById('login-install-btn');
                if (banner) banner.classList.add('show');
                if (loginBtn) loginBtn.style.display = 'inline-flex';
            }
        }, 3000);
    });

    // Detect if installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
        document.body.classList.add('pwa-installed');
    }
}

// ===== NETWORK LISTENERS =====
function setupNetworkListeners() {
    const offlineIndicator = document.getElementById('offline-indicator');
    const dot = document.getElementById('connection-status-dot');
    const text = document.getElementById('connection-status-text');
    const settingsStatus = document.getElementById('settings-connection-status');

    function updateStatus() {
        const isOnline = navigator.onLine;

        if (isOnline) {
            offlineIndicator?.classList.remove('show');
            if (dot) dot.style.background = 'var(--success-color)';
            if (text) text.textContent = 'متصل';
            if (settingsStatus) {
                settingsStatus.innerHTML = '<i class="fas fa-wifi"></i> متصل';
                settingsStatus.style.color = 'var(--success-color)';
            }
        } else {
            offlineIndicator?.classList.add('show');
            if (dot) dot.style.background = 'var(--warning-color)';
            if (text) text.textContent = 'غير متصل';
            if (settingsStatus) {
                settingsStatus.innerHTML = '<i class="fas fa-wifi-slash"></i> غير متصل';
                settingsStatus.style.color = 'var(--warning-color)';
            }
            if (document.getElementById('offline-notify')?.checked) {
                showToast('warning', 'أنت في وضع عدم الاتصال. البيانات ستحفظ محلياً.');
            }
        }
    }

    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    updateStatus();
}

// ===== DEEP LINKING =====
function handleDeepLink() {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    const action = params.get('action');

    if (tab) {
        // Will switch after login
        window.pendingTab = tab;
        window.pendingAction = action;
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const remember = document.getElementById('remember').checked;

    showLoading(true);

    try {
        const users = await getAllRecords('users');
        const user = users.find(u => u.username === username && u.password === password);

        if (user) {
            if (!user.active) {
                showToast('error', 'الحساب معطل. يرجى التواصل مع المدير');
                showLoading(false);
                return;
            }

            currentUser = user;
            user.last_login = new Date().toISOString();
            await updateRecord('users', user);

            if (remember) {
                localStorage.setItem('rememberedUser', username);
            } else {
                localStorage.removeItem('rememberedUser');
            }

            document.getElementById('current-user-name').textContent = user.name;
            document.getElementById('current-user-role').textContent = 
                user.role === 'admin' ? 'مدير النظام' : 
                user.role === 'editor' ? 'محرر بيانات' : 'مشاهد';

            if (user.role !== 'admin') {
                document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
            }

            document.getElementById('login-screen').classList.add('hidden');
            document.getElementById('main-app').classList.remove('hidden');

            // Handle deep link
            if (window.pendingTab) {
                await switchTab(window.pendingTab);
                if (window.pendingAction === 'add') {
                    setTimeout(() => openModal('add'), 500);
                }
                window.pendingTab = null;
                window.pendingAction = null;
            } else {
                await loadDashboard();
            }

            showToast('success', 'تم تسجيل الدخول بنجاح');
            await logActivity('login', `تسجيل دخول المستخدم ${user.name}`);
        } else {
            showToast('error', 'اسم المستخدم أو كلمة المرور غير صحيحة');
        }
    } catch (error) {
        console.error('Login error:', error);
        showToast('error', 'خطأ في تسجيل الدخول');
    } finally {
        showLoading(false);
    }
}

async function logout() {
    if (currentUser) {
        await logActivity('logout', `تسجيل خروج المستخدم ${currentUser.name}`);
    }
    currentUser = null;
    document.getElementById('main-app').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('password').value = '';
    showToast('info', 'تم تسجيل الخروج');
}

function togglePassword() {
    const passwordInput = document.getElementById('password');
    const eyeIcon = document.getElementById('eye-icon');

    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        eyeIcon.classList.remove('fa-eye');
        eyeIcon.classList.add('fa-eye-slash');
    } else {
        passwordInput.type = 'password';
        eyeIcon.classList.remove('fa-eye-slash');
        eyeIcon.classList.add('fa-eye');
    }
}

async function switchTab(tab) {
    currentTab = tab;

    document.querySelectorAll('.sidebar-nav li').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.tab === tab) item.classList.add('active');
    });

    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    document.getElementById(`tab-${tab}`).classList.add('active');

    const titles = {
        dashboard: { title: 'لوحة التحكم', subtitle: 'نظرة عامة على قطاع الصيد البحري' },
        data: { title: 'إدارة البيانات', subtitle: 'إضافة، تعديل، حذف وحفظ البيانات' },
        archive: { title: 'الأرشيف', subtitle: 'استعراض البيانات حسب السنة والبلدية' },
        charts: { title: 'الرسوم البيانية', subtitle: 'تحليلات بصرية للبيانات' },
        map: { title: 'التموقع الجغرافي', subtitle: 'خريطة تفاعلية لمواقع البلديات' },
        reports: { title: 'التقارير', subtitle: 'توليد تقارير شاملة' },
        sync: { title: 'المزامنة', subtitle: 'مزامنة البيانات مع Google Drive' },
        users: { title: 'إدارة المستخدمين', subtitle: 'إدارة الحسابات والصلاحيات' },
        settings: { title: 'الإعدادات', subtitle: 'تخصيص المنصة' }
    };

    document.getElementById('page-title').textContent = titles[tab].title;
    document.getElementById('page-subtitle').textContent = titles[tab].subtitle;

    // Close sidebar on mobile
    if (window.innerWidth <= 768) {
        document.getElementById('sidebar').classList.remove('open');
    }

    switch (tab) {
        case 'dashboard': await loadDashboard(); break;
        case 'data': await loadDataTable(); break;
        case 'archive': await loadArchive(); break;
        case 'charts': await loadCharts(); break;
        case 'map': await loadMap(); break;
        case 'users': await loadUsers(); break;
    }
}

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (window.innerWidth <= 768) {
        sidebar.classList.toggle('open');
    } else {
        sidebar.classList.toggle('collapsed');
    }
}

function updateDate() {
    const options = { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' };
    document.getElementById('current-date').textContent = new Date().toLocaleDateString('ar-DZ', options);
}

function populateCommuneSelects() {
    const selects = ['form-commune', 'archive-commune'];
    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (select) {
            select.innerHTML = '<option value="">اختر البلدية</option>' +
                COMMUNES.map(c => `<option value="${c}">${c}</option>`).join('');
        }
    });
}

// ===== DASHBOARD =====
async function loadDashboard() {
    const records = await getAllRecords('records');

    const totalPorts = records.reduce((sum, r) => sum + (r.p1 || 0) + (r.p2 || 0) + (r.p3 || 0), 0);
    const totalFarms = records.reduce((sum, r) => sum + (r.f1 || 0), 0);
    const totalProduction = records.reduce((sum, r) => sum + (r.f2 || 0), 0);

    document.getElementById('stat-ports').textContent = totalPorts;
    document.getElementById('stat-farms').textContent = totalFarms;
    document.getElementById('stat-production').textContent = totalProduction.toLocaleString();

    const sortedByProduction = [...records].sort((a, b) => (b.f2 || 0) - (a.f2 || 0)).slice(0, 5);
    const maxProd = sortedByProduction[0]?.f2 || 1;

    document.getElementById('top-communes').innerHTML = sortedByProduction.map((r, i) => `
        <div class="top-commune-item">
            <div class="top-commune-rank">${i + 1}</div>
            <div class="top-commune-info">
                <div class="top-commune-name">${r.commune}</div>
                <div class="top-commune-value">${r.f2 || 0} طن</div>
            </div>
            <div class="top-commune-bar"><div class="top-commune-bar-fill" style="width: ${((r.f2 || 0) / maxProd * 100)}%"></div></div>
        </div>
    `).join('');

    const activities = await getAllRecords('activities');
    const recentActivities = activities.slice(-5).reverse();

    document.getElementById('activity-list').innerHTML = recentActivities.map(a => {
        const iconClass = a.action.includes('add') ? 'add' : a.action.includes('edit') ? 'edit' : 'delete';
        const icon = a.action.includes('add') ? 'fa-plus' : a.action.includes('edit') ? 'fa-edit' : 'fa-trash';
        return `
            <div class="activity-item">
                <div class="activity-icon ${iconClass}"><i class="fas ${icon}"></i></div>
                <div class="activity-content">
                    <div class="activity-text">${a.details}</div>
                    <div class="activity-time">${formatDate(a.timestamp)}</div>
                </div>
            </div>
        `;
    }).join('') || '<div style="text-align: center; color: var(--text-muted); padding: 20px;">لا توجد نشاطات حديثة</div>';

    renderProductionChart(records);
    renderFarmsChart(records);
}

function renderProductionChart(records) {
    const ctx = document.getElementById('production-chart');
    if (!ctx) return;
    if (charts.production) charts.production.destroy();

    const withProduction = records.filter(r => r.f2 > 0);

    charts.production = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: withProduction.map(r => r.commune),
            datasets: [{
                label: 'إنتاج المزارع (طن)',
                data: withProduction.map(r => r.f2),
                backgroundColor: 'rgba(15, 52, 96, 0.8)',
                borderColor: 'rgba(15, 52, 96, 1)',
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
                x: { grid: { display: false } }
            }
        }
    });
}

function renderFarmsChart(records) {
    const ctx = document.getElementById('farms-chart');
    if (!ctx) return;
    if (charts.farms) charts.farms.destroy();

    const withFarms = records.filter(r => r.f1 > 0);

    charts.farms = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: withFarms.map(r => r.commune),
            datasets: [{
                data: withFarms.map(r => r.f1),
                backgroundColor: ['#0f3460', '#e94560', '#10b981', '#f59e0b', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { padding: 15, font: { size: 12 } } }
            }
        }
    });
}

// ===== DATA MANAGEMENT =====
async function loadDataTable() {
    await filterData();
}

async function filterData() {
    const searchTerm = document.getElementById('search-commune').value.toLowerCase();
    const yearFilter = document.getElementById('filter-year').value;
    const typeFilter = document.getElementById('filter-type').value;

    let records = await getAllRecords('records');

    if (searchTerm) records = records.filter(r => r.commune.toLowerCase().includes(searchTerm));
    if (yearFilter) records = records.filter(r => r.year == yearFilter);
    if (typeFilter) {
        switch (typeFilter) {
            case 'farms': records = records.filter(r => r.f1 > 0); break;
            case 'ports': records = records.filter(r => r.p1 > 0 || r.p2 > 0 || r.p3 > 0); break;
            case 'schools': records = records.filter(r => r.s1 > 0); break;
        }
    }

    renderTable(records);
}

function renderTable(records) {
    const tbody = document.getElementById('table-body');
    const totalRecords = records.length;

    document.getElementById('total-records').textContent = totalRecords;
    document.getElementById('showing-start').textContent = totalRecords > 0 ? 1 : 0;
    document.getElementById('showing-end').textContent = totalRecords;

    tbody.innerHTML = records.map(record => `
        <tr>
            <td><input type="checkbox" class="record-checkbox" data-id="${record.id}"></td>
            <td><strong>${record.commune}</strong></td>
            <td><span class="badge badge-info">${record.year}</span></td>
            <td>${record.p1 || '-'}</td>
            <td>${record.p2 || '-'}</td>
            <td>${record.p3 || '-'}</td>
            <td>${record.c1 || '-'}</td>
            <td>${record.c2 || '-'}</td>
            <td>${record.c3 || '-'}</td>
            <td>${record.c4 || '-'}</td>
            <td>${record.t1 || '-'}</td>
            <td>${record.t2 || '-'}</td>
            <td>${record.t3 || '-'}</td>
            <td>${record.f1 || '-'}</td>
            <td><strong>${record.f2 || '-'}</strong></td>
            <td>${record.s1 || '-'}</td>
            <td>
                <div style="display: flex; gap: 6px;">
                    <button class="btn btn-sm btn-info" onclick="editRecord(${record.id})" title="تعديل"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-sm btn-danger" onclick="deleteRecord(${record.id})" title="حذف"><i class="fas fa-trash"></i></button>
                </div>
            </td>
        </tr>
    `).join('');

    document.querySelectorAll('.record-checkbox').forEach(cb => {
        cb.addEventListener('change', updateSelectAllState);
    });
}

function toggleSelectAll() {
    const selectAll = document.getElementById('select-all');
    document.querySelectorAll('.record-checkbox').forEach(cb => cb.checked = selectAll.checked);
}

function updateSelectAllState() {
    const checkboxes = document.querySelectorAll('.record-checkbox');
    const checked = document.querySelectorAll('.record-checkbox:checked');
    document.getElementById('select-all').checked = checkboxes.length === checked.length && checkboxes.length > 0;
}

function openModal(mode) {
    editingRecordId = null;
    document.getElementById('modal-title').textContent = mode === 'add' ? 'إضافة سجل جديد' : 'تعديل السجل';
    document.getElementById('record-modal').classList.remove('hidden');
    if (mode === 'add') {
        document.getElementById('record-form').reset();
        document.getElementById('form-year').value = new Date().getFullYear();
    }

    // Prevent body scroll on mobile
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    document.getElementById('record-modal').classList.add('hidden');
    editingRecordId = null;
    document.body.style.overflow = '';
}

async function editRecord(id) {
    const record = await getRecordById('records', id);
    if (!record) return;

    editingRecordId = id;
    document.getElementById('modal-title').textContent = 'تعديل السجل';
    document.getElementById('form-commune').value = record.commune;
    document.getElementById('form-year').value = record.year;
    document.getElementById('form-p1').value = record.p1 || 0;
    document.getElementById('form-p2').value = record.p2 || 0;
    document.getElementById('form-p3').value = record.p3 || 0;
    document.getElementById('form-c1').value = record.c1 || 0;
    document.getElementById('form-c2').value = record.c2 || 0;
    document.getElementById('form-c3').value = record.c3 || 0;
    document.getElementById('form-c4').value = record.c4 || 0;
    document.getElementById('form-t1').value = record.t1 || 0;
    document.getElementById('form-t2').value = record.t2 || 0;
    document.getElementById('form-t3').value = record.t3 || 0;
    document.getElementById('form-f1').value = record.f1 || 0;
    document.getElementById('form-f2').value = record.f2 || 0;
    document.getElementById('form-s1').value = record.s1 || 0;
    document.getElementById('record-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

async function saveRecord() {
    const commune = document.getElementById('form-commune').value;
    const year = parseInt(document.getElementById('form-year').value);

    if (!commune || !year) {
        showToast('error', 'يرجى ملء البلدية والسنة');
        return;
    }

    const record = {
        commune, year,
        p1: parseInt(document.getElementById('form-p1').value) || 0,
        p2: parseInt(document.getElementById('form-p2').value) || 0,
        p3: parseInt(document.getElementById('form-p3').value) || 0,
        c1: parseInt(document.getElementById('form-c1').value) || 0,
        c2: parseInt(document.getElementById('form-c2').value) || 0,
        c3: parseInt(document.getElementById('form-c3').value) || 0,
        c4: parseInt(document.getElementById('form-c4').value) || 0,
        t1: parseFloat(document.getElementById('form-t1').value) || 0,
        t2: parseFloat(document.getElementById('form-t2').value) || 0,
        t3: parseFloat(document.getElementById('form-t3').value) || 0,
        f1: parseInt(document.getElementById('form-f1').value) || 0,
        f2: parseFloat(document.getElementById('form-f2').value) || 0,
        s1: parseInt(document.getElementById('form-s1').value) || 0,
        updated_at: new Date().toISOString()
    };

    try {
        if (editingRecordId) {
            record.id = editingRecordId;
            await updateRecord('records', record);
            showToast('success', 'تم تحديث السجل بنجاح');
            await logActivity('edit', `تعديل سجل ${commune} - ${year}`);
        } else {
            record.created_at = new Date().toISOString();
            await addRecord('records', record);
            showToast('success', 'تم إضافة السجل بنجاح');
            await logActivity('add', `إضافة سجل جديد ${commune} - ${year}`);
        }
        closeModal();
        await filterData();

        // Sync if online
        if (navigator.onLine) {
            requestBackgroundSync();
        }
    } catch (error) {
        console.error('Save error:', error);
        showToast('error', 'خطأ في حفظ السجل');
    }
}

async function deleteRecord(id) {
    if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
    try {
        const record = await getRecordById('records', id);
        await deleteRecordFromDB('records', id);
        showToast('success', 'تم حذف السجل بنجاح');
        await logActivity('delete', `حذف سجل ${record.commune} - ${record.year}`);
        await filterData();
    } catch (error) {
        console.error('Delete error:', error);
        showToast('error', 'خطأ في حذف السجل');
    }
}

async function deleteRecordFromDB(storeName, id) {
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    return new Promise((resolve, reject) => {
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

// ===== BACKGROUND SYNC =====
async function requestBackgroundSync() {
    if ('sync' in navigator.serviceWorker) {
        try {
            const registration = await navigator.serviceWorker.ready;
            await registration.sync.register('sync-data');
        } catch (error) {
            console.log('Background sync not supported');
        }
    }
}

// ===== ARCHIVE =====
async function loadArchive() {
    const year = document.getElementById('archive-year').value;
    const commune = document.getElementById('archive-commune').value;

    let records = await getAllRecords('records');
    if (year) records = records.filter(r => r.year == year);
    if (commune) records = records.filter(r => r.commune === commune);

    const container = document.getElementById('archive-content');

    if (records.length === 0) {
        container.innerHTML = `
            <div class="card" style="text-align: center; padding: 60px; color: var(--text-muted);">
                <i class="fas fa-inbox" style="font-size: 48px; margin-bottom: 16px;"></i>
                <h3>لا توجد بيانات للفترة المحددة</h3>
            </div>
        `;
        return;
    }

    container.innerHTML = records.map(record => `
        <div class="archive-card">
            <div class="archive-header">
                <h4>${record.commune}</h4>
                <span class="badge badge-info">${record.year}</span>
            </div>
            <div class="archive-stats">
                <div class="archive-stat"><span class="archive-stat-label">الموانئ</span><span class="archive-stat-value">${(record.p1 || 0) + (record.p2 || 0) + (record.p3 || 0)}</span></div>
                <div class="archive-stat"><span class="archive-stat-label">السفن</span><span class="archive-stat-value">${(record.c1 || 0) + (record.c2 || 0) + (record.c3 || 0) + (record.c4 || 0)}</span></div>
                <div class="archive-stat"><span class="archive-stat-label">المزارع</span><span class="archive-stat-value">${record.f1 || 0}</span></div>
                <div class="archive-stat"><span class="archive-stat-label">الإنتاج (طن)</span><span class="archive-stat-value">${record.f2 || 0}</span></div>
                <div class="archive-stat"><span class="archive-stat-label">المدارس</span><span class="archive-stat-value">${record.s1 || 0}</span></div>
                <div class="archive-stat"><span class="archive-stat-label">إنتاج الصيد (طن)</span><span class="archive-stat-value">${(record.t1 || 0) + (record.t2 || 0) + (record.t3 || 0)}</span></div>
            </div>
        </div>
    `).join('');
}

// ===== CHARTS =====
async function loadCharts() {
    const records = await getAllRecords('records');
    renderYearlyProductionChart(records);
    renderShipsChart(records);
    renderFishTypesChart(records);
    renderSchoolsChart(records);
    renderSummaryTable(records);
}

function renderYearlyProductionChart(records) {
    const ctx = document.getElementById('yearly-production-chart');
    if (!ctx) return;
    if (charts.yearlyProduction) charts.yearlyProduction.destroy();

    const years = [...new Set(records.map(r => r.year))].sort();
    const data = years.map(year => records.filter(r => r.year === year).reduce((sum, r) => sum + (r.f2 || 0), 0));

    charts.yearlyProduction = new Chart(ctx, {
        type: 'line',
        data: { labels: years, datasets: [{ label: 'إنتاج المزارع (طن)', data, borderColor: '#0f3460', backgroundColor: 'rgba(15, 52, 96, 0.1)', fill: true, tension: 0.4, pointRadius: 6, pointBackgroundColor: '#0f3460' }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }, x: { grid: { display: false } } } }
    });
}

function renderShipsChart(records) {
    const ctx = document.getElementById('ships-chart');
    if (!ctx) return;
    if (charts.ships) charts.ships.destroy();

    const totals = {
        'شالوتييه': records.reduce((sum, r) => sum + (r.c1 || 0), 0),
        'ساردينييه': records.reduce((sum, r) => sum + (r.c2 || 0), 0),
        'قوارب صغيرة': records.reduce((sum, r) => sum + (r.c3 || 0), 0),
        'تونييه': records.reduce((sum, r) => sum + (r.c4 || 0), 0)
    };

    charts.ships = new Chart(ctx, {
        type: 'pie',
        data: { labels: Object.keys(totals), datasets: [{ data: Object.values(totals), backgroundColor: ['#0f3460', '#e94560', '#10b981', '#f59e0b'] }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { padding: 15 } } } }
    });
}

function renderFishTypesChart(records) {
    const ctx = document.getElementById('fish-types-chart');
    if (!ctx) return;
    if (charts.fishTypes) charts.fishTypes.destroy();

    const totals = {
        'تونة': records.reduce((sum, r) => sum + (r.t1 || 0), 0),
        'سمك أبيض': records.reduce((sum, r) => sum + (r.t2 || 0), 0),
        'سمك أزرق': records.reduce((sum, r) => sum + (r.t3 || 0), 0)
    };

    charts.fishTypes = new Chart(ctx, {
        type: 'bar',
        data: { labels: Object.keys(totals), datasets: [{ label: 'الإنتاج (طن)', data: Object.values(totals), backgroundColor: ['#e94560', '#3b82f6', '#10b981'], borderRadius: 6 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }, x: { grid: { display: false } } } }
    });
}

function renderSchoolsChart(records) {
    const ctx = document.getElementById('schools-chart');
    if (!ctx) return;
    if (charts.schools) charts.schools.destroy();

    const withSchools = records.filter(r => r.s1 > 0);

    charts.schools = new Chart(ctx, {
        type: 'bar',
        data: { labels: withSchools.map(r => r.commune), datasets: [{ label: 'عدد المدارس', data: withSchools.map(r => r.s1), backgroundColor: '#f59e0b', borderRadius: 6 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } }, x: { grid: { display: false } } } }
    });
}

function renderSummaryTable(records) {
    const years = [2024, 2025, 2026];
    const metrics = [
        { name: 'المزارع السمكية', key: 'f1' },
        { name: 'إنتاج المزارع (طن)', key: 'f2' },
        { name: 'الموانئ', keys: ['p1', 'p2', 'p3'] },
        { name: 'السفن', keys: ['c1', 'c2', 'c3', 'c4'] },
        { name: 'مدارس التكوين', key: 's1' }
    ];

    const tbody = document.getElementById('summary-body');

    tbody.innerHTML = metrics.map(metric => {
        const values = years.map(year => {
            const yearRecords = records.filter(r => r.year === year);
            if (metric.keys) {
                return yearRecords.reduce((sum, r) => sum + metric.keys.reduce((s, k) => s + (r[k] || 0), 0), 0);
            }
            return yearRecords.reduce((sum, r) => sum + (r[metric.key] || 0), 0);
        });

        const evolution = values[2] - values[0];
        const percentage = values[0] > 0 ? ((evolution / values[0]) * 100).toFixed(1) : 0;

        return `
            <tr>
                <td><strong>${metric.name}</strong></td>
                <td>${values[0].toLocaleString()}</td>
                <td>${values[1].toLocaleString()}</td>
                <td>${values[2].toLocaleString()}</td>
                <td class="${evolution >= 0 ? 'positive' : 'negative'}">${evolution >= 0 ? '+' : ''}${evolution.toLocaleString()}</td>
                <td class="${evolution >= 0 ? 'positive' : 'negative'}">${evolution >= 0 ? '+' : ''}${percentage}%</td>
            </tr>
        `;
    }).join('');
}

// ===== MAP =====
async function loadMap() {
    if (mapInstance) { mapInstance.remove(); mapInstance = null; }

    mapInstance = L.map('map').setView([35.3167, -1.1333], 10);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: 'OpenStreetMap' }).addTo(mapInstance);
    await updateMap();
}

async function updateMap() {
    if (!mapInstance) return;
    mapMarkers.forEach(marker => mapInstance.removeLayer(marker));
    mapMarkers = [];

    const showFarms = document.getElementById('show-farms').checked;
    const showPorts = document.getElementById('show-ports').checked;
    const showSchools = document.getElementById('show-schools').checked;

    const records = await getAllRecords('records');
    let communesCount = 0, farmsCount = 0, portsCount = 0;

    records.forEach(record => {
        const coords = COMMUNE_COORDS[record.commune];
        if (!coords) return;
        communesCount++;

        if (showFarms && record.f1 > 0) {
            const marker = L.circleMarker([coords.lat, coords.lng], {
                radius: 8 + record.f1 * 2, fillColor: '#10b981', color: '#10b981',
                weight: 2, opacity: 0.8, fillOpacity: 0.6
            }).addTo(mapInstance);
            marker.bindPopup(`<strong>${record.commune}</strong><br>مزارع سمكية: ${record.f1}<br>إنتاج: ${record.f2} طن`);
            mapMarkers.push(marker);
            farmsCount += record.f1;
        }

        if (showPorts && (record.p1 > 0 || record.p2 > 0 || record.p3 > 0)) {
            const totalPorts = (record.p1 || 0) + (record.p2 || 0) + (record.p3 || 0);
            const marker = L.marker([coords.lat + 0.01, coords.lng + 0.01]).addTo(mapInstance);
            marker.bindPopup(`<strong>${record.commune}</strong><br>موانئ: ${totalPorts}`);
            mapMarkers.push(marker);
            portsCount += totalPorts;
        }

        if (showSchools && record.s1 > 0) {
            const marker = L.marker([coords.lat - 0.01, coords.lng - 0.01]).addTo(mapInstance);
            marker.bindPopup(`<strong>${record.commune}</strong><br>مدارس تكوين: ${record.s1}`);
            mapMarkers.push(marker);
        }
    });

    document.getElementById('map-communes-count').textContent = communesCount;
    document.getElementById('map-farms-count').textContent = farmsCount;
    document.getElementById('map-ports-count').textContent = portsCount;
}

// ===== USERS =====
async function loadUsers() {
    const users = await getAllRecords('users');
    renderUsersTable(users);
}

function renderUsersTable(users) {
    const tbody = document.getElementById('users-body');
    tbody.innerHTML = users.map(user => `
        <tr>
            <td>${user.id}</td>
            <td><strong>${user.name}</strong></td>
            <td>${user.username}</td>
            <td><span class="badge ${user.role === 'admin' ? 'badge-danger' : user.role === 'editor' ? 'badge-info' : 'badge-success'}">${user.role === 'admin' ? 'مدير' : user.role === 'editor' ? 'محرر' : 'مشاهد'}</span></td>
            <td><span class="badge ${user.active ? 'badge-success' : 'badge-warning'}">${user.active ? 'نشط' : 'معطل'}</span></td>
            <td>${user.last_login ? formatDate(user.last_login) : 'لم يسبق له'}</td>
            <td>${formatDate(user.created_at)}</td>
            <td>
                <div style="display: flex; gap: 6px;">
                    <button class="btn btn-sm ${user.active ? 'btn-warning' : 'btn-success'}" onclick="toggleUserStatus(${user.id})" title="${user.active ? 'تعطيل' : 'تفعيل'}"><i class="fas ${user.active ? 'fa-ban' : 'fa-check'}"></i></button>
                    <button class="btn btn-sm btn-danger" onclick="deleteUser(${user.id})" title="حذف"><i class="fas fa-trash"></i></button>
                </div>
            </td>
        </tr>
    `).join('');
}

async function filterUsers() {
    const searchTerm = document.getElementById('search-user').value.toLowerCase();
    const roleFilter = document.getElementById('filter-role').value;
    let users = await getAllRecords('users');
    if (searchTerm) users = users.filter(u => u.name.toLowerCase().includes(searchTerm) || u.username.toLowerCase().includes(searchTerm));
    if (roleFilter) users = users.filter(u => u.role === roleFilter);
    renderUsersTable(users);
}

function openUserModal() {
    editingUserId = null;
    document.getElementById('user-modal-title').textContent = 'مستخدم جديد';
    document.getElementById('user-form').reset();
    document.getElementById('user-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeUserModal() {
    document.getElementById('user-modal').classList.add('hidden');
    editingUserId = null;
    document.body.style.overflow = '';
}

async function saveUser() {
    const name = document.getElementById('user-name').value;
    const username = document.getElementById('user-username').value;
    const email = document.getElementById('user-email').value;
    const password = document.getElementById('user-password').value;
    const passwordConfirm = document.getElementById('user-password-confirm').value;
    const role = document.getElementById('user-role').value;

    if (!name || !username || !password) {
        showToast('error', 'يرجى ملء جميع الحقول الإلزامية');
        return;
    }
    if (password !== passwordConfirm) {
        showToast('error', 'كلمتا المرور غير متطابقتين');
        return;
    }

    const existingUsers = await getAllRecords('users');
    if (existingUsers.some(u => u.username === username && u.id !== editingUserId)) {
        showToast('error', 'اسم المستخدم موجود مسبقاً');
        return;
    }

    const user = { name, username, email, password, role, active: true, created_at: new Date().toISOString() };

    try {
        if (editingUserId) {
            user.id = editingUserId;
            await updateRecord('users', user);
            showToast('success', 'تم تحديث المستخدم بنجاح');
        } else {
            await addRecord('users', user);
            showToast('success', 'تم إضافة المستخدم بنجاح');
            await logActivity('add_user', `إضافة مستخدم جديد: ${name}`);
        }
        closeUserModal();
        await loadUsers();
    } catch (error) {
        console.error('Save user error:', error);
        showToast('error', 'خطأ في حفظ المستخدم');
    }
}

async function toggleUserStatus(id) {
    const user = await getRecordById('users', id);
    if (!user) return;
    user.active = !user.active;
    await updateRecord('users', user);
    showToast('success', `تم ${user.active ? 'تفعيل' : 'تعطيل'} المستخدم بنجاح`);
    await loadUsers();
}

async function deleteUser(id) {
    if (!confirm('هل أنت متأكد من حذف هذا المستخدم؟')) return;
    try {
        const user = await getRecordById('users', id);
        await deleteRecordFromDB('users', id);
        showToast('success', 'تم حذف المستخدم بنجاح');
        await logActivity('delete_user', `حذف المستخدم: ${user.name}`);
        await loadUsers();
    } catch (error) {
        console.error('Delete user error:', error);
        showToast('error', 'خطأ في حذف المستخدم');
    }
}

// ===== EXPORT / IMPORT =====
async function exportToExcel() {
    showLoading(true);
    try {
        const records = await getAllRecords('records');
        const data = records.map(r => ({
            'البلدية': r.commune, 'السنة': r.year,
            'ميناء ترفيه': r.p1 || 0, 'ميناء صيد': r.p2 || 0, 'ميناء مختلط': r.p3 || 0,
            'شالوتييه': r.c1 || 0, 'ساردينييه': r.c2 || 0, 'قوارب صغيرة': r.c3 || 0, 'تونييه': r.c4 || 0,
            'تونة (طن)': r.t1 || 0, 'سمك أبيض (طن)': r.t2 || 0, 'سمك أزرق (طن)': r.t3 || 0,
            'مزارع': r.f1 || 0, 'إنتاج مزارع (طن)': r.f2 || 0, 'مدارس تكوين': r.s1 || 0
        }));

        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'بيانات الصيد');
        ws['!cols'] = [{ wch: 20 }, { wch: 8 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 10 }];
        XLSX.writeFile(wb, `بيانات_الصيد_${new Date().toISOString().split('T')[0]}.xlsx`);
        showToast('success', 'تم تصدير البيانات بنجاح');
        await logActivity('export', 'تصدير البيانات إلى Excel');
    } catch (error) {
        console.error('Export error:', error);
        showToast('error', 'خطأ في تصدير البيانات');
    } finally {
        showLoading(false);
    }
}

async function exportArchive() {
    const year = document.getElementById('archive-year').value;
    const commune = document.getElementById('archive-commune').value;
    showLoading(true);
    try {
        let records = await getAllRecords('records');
        if (year) records = records.filter(r => r.year == year);
        if (commune) records = records.filter(r => r.commune === commune);

        const data = records.map(r => ({
            'البلدية': r.commune, 'السنة': r.year,
            'مزارع': r.f1 || 0, 'إنتاج (طن)': r.f2 || 0,
            'الموانئ': (r.p1 || 0) + (r.p2 || 0) + (r.p3 || 0),
            'السفن': (r.c1 || 0) + (r.c2 || 0) + (r.c3 || 0) + (r.c4 || 0),
            'مدارس': r.s1 || 0
        }));

        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'الأرشيف');
        XLSX.writeFile(wb, commune ? `أرشيف_${commune}_${year}.xlsx` : `أرشيف_${year}.xlsx`);
        showToast('success', 'تم تصدير الأرشيف بنجاح');
    } catch (error) {
        console.error('Export archive error:', error);
        showToast('error', 'خطأ في تصدير الأرشيف');
    } finally {
        showLoading(false);
    }
}

async function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    showLoading(true);
    try {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data);
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(sheet);

        let imported = 0;
        for (const row of jsonData) {
            const record = {
                commune: row['البلدية'] || row['commune'],
                year: parseInt(row['السنة'] || row['year']) || new Date().getFullYear(),
                p1: parseInt(row['ميناء ترفيه'] || row['p1']) || 0,
                p2: parseInt(row['ميناء صيد'] || row['p2']) || 0,
                p3: parseInt(row['ميناء مختلط'] || row['p3']) || 0,
                c1: parseInt(row['شالوتييه'] || row['c1']) || 0,
                c2: parseInt(row['ساردينييه'] || row['c2']) || 0,
                c3: parseInt(row['قوارب صغيرة'] || row['c3']) || 0,
                c4: parseInt(row['تونييه'] || row['c4']) || 0,
                t1: parseFloat(row['تونة (طن)'] || row['t1']) || 0,
                t2: parseFloat(row['سمك أبيض (طن)'] || row['t2']) || 0,
                t3: parseFloat(row['سمك أزرق (طن)'] || row['t3']) || 0,
                f1: parseInt(row['مزارع'] || row['f1']) || 0,
                f2: parseFloat(row['إنتاج مزارع (طن)'] || row['f2']) || 0,
                s1: parseInt(row['مدارس تكوين'] || row['s1']) || 0,
                created_at: new Date().toISOString()
            };
            if (record.commune) { await addRecord('records', record); imported++; }
        }
        showToast('success', `تم استيراد ${imported} سجل بنجاح`);
        await logActivity('import', `استيراد ${imported} سجل من ملف Excel`);
        await filterData();
    } catch (error) {
        console.error('Import error:', error);
        showToast('error', 'خطأ في استيراد الملف');
    } finally {
        showLoading(false);
        event.target.value = '';
    }
}

// ===== GOOGLE DRIVE INTEGRATION =====
async function backupToGoogleDrive() {
    showLoading(true);
    try {
        const data = await exportAllData();
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `fishing_backup_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast('success', 'تم تحميل ملف النسخة الاحتياطية. ارفعه الآن على Google Drive.');

        setTimeout(() => {
            window.open('https://drive.google.com/drive/my-drive', '_blank');
        }, 1000);

        await logActivity('backup', 'تصدير نسخة احتياطية للسحابة');
    } catch (error) {
        console.error('Backup error:', error);
        showToast('error', 'خطأ في إنشاء النسخة الاحتياطية');
    } finally {
        showLoading(false);
    }
}

async function restoreFromGoogleDrive() {
    showToast('info', 'افتح Google Drive وحمّل ملف النسخة الاحتياطية، ثم استخدم "استيراد نسخة" في الإعدادات');
    setTimeout(() => {
        window.open('https://drive.google.com/drive/my-drive', '_blank');
    }, 1000);
}

// ===== SETTINGS =====
function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('darkMode', document.body.classList.contains('dark-mode'));
    if (currentTab === 'charts') loadCharts();
}

function changeFontSize() {
    const size = document.getElementById('font-size').value;
    const sizes = { small: '14px', medium: '16px', large: '18px' };
    document.documentElement.style.fontSize = sizes[size];
    localStorage.setItem('fontSize', size);
}

async function backupData() {
    showLoading(true);
    try {
        const data = await exportAllData();
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('success', 'تم تصدير النسخة الاحتياطية بنجاح');
        await logActivity('backup', 'تصدير نسخة احتياطية');
    } catch (error) {
        console.error('Backup error:', error);
        showToast('error', 'خطأ في تصدير النسخة الاحتياطية');
    } finally {
        showLoading(false);
    }
}

async function restoreData(event) {
    const file = event.target.files[0];
    if (!file) return;
    showLoading(true);
    try {
        const text = await file.text();
        await importData(text);
        showToast('success', 'تم استعادة البيانات بنجاح');
        await logActivity('restore', 'استعادة بيانات من نسخة احتياطية');
        switchTab(currentTab);
    } catch (error) {
        console.error('Restore error:', error);
        showToast('error', 'خطأ في استعادة البيانات');
    } finally {
        showLoading(false);
        event.target.value = '';
    }
}

async function clearAllData() {
    if (!confirm('هل أنت متأكد من حذف جميع البيانات؟ هذا الإجراء لا يمكن التراجع عنه!')) return;
    if (!confirm('تأكيد نهائي: سيتم حذف جميع السجلات والمستخدمين!')) return;
    showLoading(true);
    try {
        await clearAllDataFromDB();
        await seedData();
        showToast('success', 'تم حذف جميع البيانات وإعادة التهيئة');
        await logActivity('clear', 'حذف جميع البيانات');
        switchTab(currentTab);
    } catch (error) {
        console.error('Clear error:', error);
        showToast('error', 'خطأ في حذف البيانات');
    } finally {
        showLoading(false);
    }
}

// ===== PWA INSTALL =====
function installPWA() {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choiceResult) => {
            if (choiceResult.outcome === 'accepted') {
                showToast('success', 'تم تثبيت التطبيق بنجاح!');
            }
            deferredPrompt = null;
            const banner = document.getElementById('pwa-install-banner');
            if (banner) banner.classList.remove('show');
        });
    } else {
        showToast('info', 'التطبيق مثبت بالفعل أو غير متوفر للتثبيت');
    }
}

function dismissInstallBanner() {
    const banner = document.getElementById('pwa-install-banner');
    if (banner) banner.classList.remove('show');
    localStorage.setItem('installBannerDismissed', Date.now().toString());
}

async function checkForAppUpdates() {
    showLoading(true);
    try {
        const registration = await navigator.serviceWorker.ready;
        await registration.update();
        showToast('success', 'تم التحقق من التحديثات');
    } catch (error) {
        showToast('error', 'تعذر التحقق من التحديثات');
    } finally {
        showLoading(false);
    }
}

// ===== SHARE =====
async function shareApp() {
    if (navigator.share) {
        try {
            await navigator.share({
                title: 'منصة إدارة قطاع الصيد البحري',
                text: 'منصة إدارة قطاع الصيد البحري - ولاية عين تموشنت',
                url: window.location.href
            });
        } catch (error) {
            console.log('Share cancelled');
        }
    } else {
        navigator.clipboard.writeText(window.location.href);
        showToast('success', 'تم نسخ رابط التطبيق!');
    }
}

// ===== REPORTS =====
function generateReport(type) {
    showToast('info', 'جاري توليد التقرير...');
    setTimeout(() => {
        const reportWindow = window.open('', '_blank');
        reportWindow.document.write(`
            <html dir="rtl"><head><title>تقرير ${type}</title></head>
            <body style="font-family: Tajawal; padding: 40px;">
                <h1>تقرير ${type === 'annual' ? 'سنوي' : type === 'commune' ? 'بلدي' : type === 'production' ? 'الإنتاج' : 'البنية التحتية'}</h1>
                <p>تم التوليد في: ${new Date().toLocaleString('ar-DZ')}</p>
                <hr><p>هذا نموذج للتقرير. في التطبيق الكامل، سيتم توليد تقرير PDF/Word مفصل.</p>
            </body></html>
        `);
        showToast('success', 'تم توليد التقرير');
    }, 1000);
}

// ===== UTILITIES =====
function showToast(type, message) {
    const container = document.getElementById('toast-container');
    const icons = { success: 'fa-check-circle', error: 'fa-times-circle', warning: 'fa-exclamation-triangle', info: 'fa-info-circle' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<i class="fas ${icons[type]}"></i><span>${message}</span>`;
    container.appendChild(toast);

    // Vibrate on mobile for errors/warnings
    if (navigator.vibrate && (type === 'error' || type === 'warning')) {
        navigator.vibrate(200);
    }

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-20px)';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

function showLoading(show) {
    document.getElementById('loading-overlay').classList.toggle('hidden', !show);
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ar-DZ', { year: 'numeric', month: 'short', day: 'numeric' });
}

function handleGlobalSearch() {
    const query = document.getElementById('global-search').value.toLowerCase();
    if (!query) return;
    switchTab('data');
    document.getElementById('search-commune').value = query;
    filterData();
}

function loadPreferences() {
    const darkMode = localStorage.getItem('darkMode') === 'true';
    const fontSize = localStorage.getItem('fontSize') || 'medium';
    if (darkMode) {
        document.body.classList.add('dark-mode');
        document.getElementById('dark-mode').checked = true;
    }
    document.getElementById('font-size').value = fontSize;
    changeFontSize();
}

document.addEventListener('DOMContentLoaded', loadPreferences);

// ===== REFRESH CHART =====
function refreshChart(type) {
    showToast('info', 'جاري تحديث الرسم البياني...');
    setTimeout(() => {
        if (type === 'production') {
            getAllRecords('records').then(records => renderProductionChart(records));
        }
        showToast('success', 'تم تحديث الرسم البياني');
    }, 500);
}
