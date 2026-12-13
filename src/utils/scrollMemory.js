// ==========================================
// Sahifadagi o'rinni eslab qolish: mahsulotdan «orqaga» qaytilganda
// ro'yxat boshiga emas, avvalgi joyga qaytiladi.
// ==========================================

const STORAGE_KEY = 'scroll_positions_v1';
const MAX_ENTRIES = 50;

let positions = {};
try {
    positions = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}') || {};
} catch {
    positions = {};
}

let previousPath = null;
let currentPath = null;

// Oxirgi ochilgan mahsulot — orqaga qaytilganda ro'yxatda oltin halqa bilan ko'rsatiladi
let lastProductId = null;
export const setLastViewedProduct = (id) => {
    lastProductId = id == null ? null : String(id);
};

/**
 * Orqaga qaytilganda oxirgi ko'rilgan mahsulot kartochkasini qisqa vaqt yoritadi.
 * Kartochka hali chizilmagan bo'lishi mumkin — ~2.5 s davomida qidiriladi.
 */
export function highlightLastProduct() {
    const id = lastProductId;
    lastProductId = null;
    if (!id) return;
    const started = performance.now();
    const find = () => {
        const sel = `[data-product-id="${window.CSS && CSS.escape ? CSS.escape(id) : id}"]`;
        const card = [...document.querySelectorAll(sel)].find((el) => {
            const r = el.getBoundingClientRect();
            return r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
        });
        if (card) {
            card.classList.remove('card-return-highlight');
            void card.offsetWidth; // animatsiyani qaytadan boshlash
            card.classList.add('card-return-highlight');
            const done = () => card.classList.remove('card-return-highlight');
            card.addEventListener('animationend', (e) => {
                if (e.animationName === 'cardReturnRing') done();
            });
            setTimeout(done, 3500);
            return;
        }
        if (performance.now() - started < 2500) requestAnimationFrame(find);
    };
    // O'rin tiklanib, kartochkalar joyiga tushgach
    setTimeout(() => requestAnimationFrame(find), 150);
}

/** Oldingi sahifa manzili (masalan, mahsulotdan «Do'konga qaytish» uchun) */
export const getPreviousPath = () => previousPath;

export function trackPath(pathname) {
    if (pathname === currentPath) return;
    previousPath = currentPath;
    currentPath = pathname;
}

function persist() {
    try {
        const keys = Object.keys(positions);
        if (keys.length > MAX_ENTRIES) {
            keys.slice(0, keys.length - MAX_ENTRIES).forEach((k) => delete positions[k]);
        }
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(positions));
    } catch { /* ignore */ }
}

export function saveScroll(key, y) {
    if (!key) return;
    delete positions[key]; // eng oxirgisi oxirida tursin (eski yozuvlar birinchi o'chadi)
    positions[key] = Math.max(0, Math.round(y));
    persist();
}

export function getSavedScroll(key) {
    return key && Object.prototype.hasOwnProperty.call(positions, key) ? positions[key] : null;
}

/**
 * Saqlangan o'ringa qaytarish. Ro'yxat hali chizilmagan bo'lishi mumkin —
 * sahifa yetarlicha uzun bo'lguncha (ko'pi bilan ~2.5 s) har kadrda urinib ko'riladi.
 * Foydalanuvchi o'zi aylantirsa — to'xtaydi.
 */
export function restoreScroll(y) {
    let cancelled = false;
    const stop = () => {
        cancelled = true;
        cleanup();
    };
    const cleanup = () => {
        window.removeEventListener('wheel', stop);
        window.removeEventListener('touchstart', stop);
        window.removeEventListener('keydown', stop);
    };
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', stop, { passive: true });
    window.addEventListener('keydown', stop);

    const started = performance.now();
    const tick = () => {
        if (cancelled) return;
        const maxY = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: Math.min(y, Math.max(0, maxY)), left: 0, behavior: 'instant' });
        const reached = maxY >= y && Math.abs(window.scrollY - y) < 2;
        if (reached || performance.now() - started > 2500) {
            cleanup();
            return;
        }
        requestAnimationFrame(tick);
    };
    tick();
    return stop;
}
