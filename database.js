// ===== Database Layer (IndexedDB / LocalStorage) - PWA Enhanced =====
const DB_NAME = 'FishingPlatformDB';
const DB_VERSION = 2; // Incremented for PWA version
let db = null;

// Initialize Database
function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            db = request.result;
            resolve(db);
        };

        request.onupgradeneeded = (event) => {
            const database = event.target.result;

            // Records store
            if (!database.objectStoreNames.contains('records')) {
                const recordsStore = database.createObjectStore('records', { keyPath: 'id', autoIncrement: true });
                recordsStore.createIndex('commune', 'commune', { unique: false });
                recordsStore.createIndex('year', 'year', { unique: false });
                recordsStore.createIndex('commune_year', ['commune', 'year'], { unique: true });
            }

            // Users store
            if (!database.objectStoreNames.contains('users')) {
                const usersStore = database.createObjectStore('users', { keyPath: 'id', autoIncrement: true });
                usersStore.createIndex('username', 'username', { unique: true });
            }

            // Activities store
            if (!database.objectStoreNames.contains('activities')) {
                const activitiesStore = database.createObjectStore('activities', { keyPath: 'id', autoIncrement: true });
                activitiesStore.createIndex('timestamp', 'timestamp', { unique: false });
            }

            // Settings store
            if (!database.objectStoreNames.contains('settings')) {
                database.createObjectStore('settings', { keyPath: 'key' });
            }

            // Pending sync store (for offline operations)
            if (!database.objectStoreNames.contains('pendingSync')) {
                database.createObjectStore('pendingSync', { keyPath: 'id', autoIncrement: true });
            }
        };
    });
}

// Generic CRUD operations
function addRecord(storeName, data) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.add(data);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function getAllRecords(storeName) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function updateRecord(storeName, data) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.put(data);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function deleteRecord(storeName, id) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

function getRecordById(storeName, id) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.get(id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// Seed initial data
async function seedData() {
    const existing = await getAllRecords('records');
    if (existing.length === 0) {
        const initialRecords = [
            { commune: "أغلال", year: 2026, p1: 0, p2: 0, p3: 0, c1: 0, c2: 0, c3: 0, c4: 0, t1: 0, t2: 0, t3: 0, f1: 1, f2: 100, s1: 0, created_at: new Date().toISOString() },
            { commune: "تارقة", year: 2026, p1: 0, p2: 0, p3: 0, c1: 0, c2: 0, c3: 0, c4: 0, t1: 0, t2: 0, t3: 0, f1: 1, f2: 200, s1: 0, created_at: new Date().toISOString() },
            { commune: "حاسي الغلة", year: 2026, p1: 0, p2: 0, p3: 0, c1: 0, c2: 0, c3: 0, c4: 0, t1: 0, t2: 0, t3: 0, f1: 1, f2: 30, s1: 0, created_at: new Date().toISOString() },
            { commune: "بني صاف", year: 2026, p1: 0, p2: 0, p3: 0, c1: 0, c2: 0, c3: 0, c4: 0, t1: 0, t2: 0, t3: 0, f1: 0, f2: 0, s1: 1, created_at: new Date().toISOString() },
            { commune: "المساعيد", year: 2026, p1: 0, p2: 0, p3: 0, c1: 0, c2: 0, c3: 0, c4: 0, t1: 0, t2: 0, t3: 0, f1: 8, f2: 3620, s1: 0, created_at: new Date().toISOString() },
        ];

        for (const record of initialRecords) {
            await addRecord('records', record);
        }
    }

    const existingUsers = await getAllRecords('users');
    if (existingUsers.length === 0) {
        const initialUsers = [
            { name: "مدير النظام", username: "admin", password: "admin", role: "admin", active: true, last_login: new Date().toISOString(), created_at: new Date().toISOString() },
            { name: "محرر بيانات", username: "editor1", password: "editor123", role: "editor", active: true, last_login: new Date().toISOString(), created_at: new Date().toISOString() },
            { name: "مشاهد", username: "viewer1", password: "viewer123", role: "viewer", active: false, last_login: null, created_at: new Date().toISOString() },
        ];

        for (const user of initialUsers) {
            await addRecord('users', user);
        }
    }
}

// Activity logging
async function logActivity(action, details) {
    const activity = {
        action,
        details,
        user: currentUser ? currentUser.username : 'unknown',
        timestamp: new Date().toISOString()
    };
    await addRecord('activities', activity);
}

// Export all data as JSON
async function exportAllData() {
    const records = await getAllRecords('records');
    const users = await getAllRecords('users');
    const activities = await getAllRecords('activities');

    return JSON.stringify({ records, users, activities, exportDate: new Date().toISOString() }, null, 2);
}

// Import data from JSON
async function importData(jsonString) {
    const data = JSON.parse(jsonString);

    if (data.records) {
        for (const record of data.records) {
            delete record.id; // Let DB assign new ID
            await addRecord('records', record);
        }
    }

    if (data.users) {
        for (const user of data.users) {
            delete user.id;
            await addRecord('users', user);
        }
    }
}

// Clear all data
async function clearAllDataFromDB() {
    const stores = ['records', 'users', 'activities', 'pendingSync'];
    for (const storeName of stores) {
        const transaction = db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        await store.clear();
    }
}
