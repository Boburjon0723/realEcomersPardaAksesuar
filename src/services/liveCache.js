// ==========================================
// Jonli kesh: ma'lumot brauzerda saqlanadi (sahifa darhol ochiladi),
// orqada yangilanadi va CRM'dagi o'zgarishlar Supabase Realtime orqali
// darhol saytga keladi.
// ==========================================
import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

const STORAGE_PREFIX = 'live_cache_v1:';
const STALE_MS = 30 * 1000; // shundan eski bo'lsa, sahifa ochilganda orqada yangilanadi
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // bundan eski saqlangan nusxa ishlatilmaydi

/** key -> { data, at, promise, fetcher, tables, listeners:Set } */
const entries = new Map();
/** table -> Set(key) */
const tableKeys = new Map();
const subscribedTables = new Set();

function readStored(key) {
    try {
        const raw = localStorage.getItem(STORAGE_PREFIX + key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || Date.now() - parsed.at > MAX_AGE_MS) return null;
        return parsed;
    } catch {
        return null;
    }
}

function writeStored(key, data, at) {
    try {
        localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify({ data, at }));
    } catch {
        // Joy tugasa — eski keshlarni tozalab, saqlamasdan davom etamiz
        try {
            Object.keys(localStorage)
                .filter((k) => k.startsWith(STORAGE_PREFIX) && k !== STORAGE_PREFIX + key)
                .forEach((k) => localStorage.removeItem(k));
        } catch { /* ignore */ }
    }
}

function getEntry(key) {
    let e = entries.get(key);
    if (!e) {
        const stored = readStored(key);
        e = {
            data: stored ? stored.data : undefined,
            at: stored ? stored.at : 0,
            fromStorage: Boolean(stored),
            failed: false,
            promise: null,
            fetcher: null,
            tables: [],
            listeners: new Set(),
        };
        entries.set(key, e);
    }
    return e;
}

function notify(e) {
    e.listeners.forEach((fn) => fn(e));
}

/** Ma'lumotni serverdan qayta olish (bir vaqtda bitta so'rov) */
function refresh(key) {
    const e = entries.get(key);
    if (!e || !e.fetcher) return Promise.resolve(e?.data);
    if (e.promise) return e.promise;
    e.promise = Promise.resolve()
        .then(() => e.fetcher())
        .then((data) => {
            // undefined — xato: eski ma'lumot qoladi
            if (data !== undefined) {
                e.data = data;
                e.at = Date.now();
                e.fromStorage = false;
                e.failed = false;
                writeStored(key, data, e.at);
                notify(e);
            } else if (e.data === undefined) {
                e.failed = true;
                notify(e);
            }
            return e.data;
        })
        .catch((err) => {
            console.error('liveCache refresh error:', key, err);
            if (e.data === undefined) {
                e.failed = true;
                notify(e);
            }
            return e.data;
        })
        .finally(() => {
            e.promise = null;
        });
    return e.promise;
}

// Bir jadvalga ketma-ket bir nechta o'zgarish kelsa (masalan, CRM 20 ta mahsulotni saqlasa),
// bitta yangilash yetadi.
const pendingTables = new Set();
let flushTimer = null;
function scheduleTableRefresh(table) {
    pendingTables.add(table);
    if (flushTimer) return;
    flushTimer = setTimeout(() => {
        flushTimer = null;
        const keys = new Set();
        pendingTables.forEach((t) => (tableKeys.get(t) || []).forEach((k) => keys.add(k)));
        pendingTables.clear();
        keys.forEach((k) => {
            const e = entries.get(k);
            // Hech kim ko'rmayotgan ma'lumot — faqat eskirgan deb belgilaymiz
            if (e && e.listeners.size === 0) e.at = 0;
            else refresh(k);
        });
    }, 400);
}

// Har jadvalga alohida kanal: bitta jadvalda realtime yoqilmagan bo'lsa, boshqalari ishlayveradi
function ensureRealtime(tables) {
    tables.forEach((table) => {
        if (subscribedTables.has(table)) return;
        subscribedTables.add(table);
        const ch = supabase
            .channel(`site-live:${table}`)
            .on('postgres_changes', { event: '*', schema: 'public', table }, () => scheduleTableRefresh(table));
        let wasConnected = false;
        ch.subscribe((status) => {
            if (status !== 'SUBSCRIBED') return;
            // Uzilishdan keyin qayta ulansa — o'tkazib yuborilgan o'zgarishlar uchun yangilaymiz
            if (wasConnected) scheduleTableRefresh(table);
            wasConnected = true;
        });
    });
}

// Realtime yoqilmagan jadvallar uchun zaxira: oynaga qaytilganda eskirganlarini yangilash
if (typeof window !== 'undefined') {
    const onBack = () => {
        if (document.visibilityState === 'hidden') return;
        entries.forEach((e, key) => {
            if (e.listeners.size && Date.now() - e.at > STALE_MS) refresh(key);
        });
    };
    window.addEventListener('focus', onBack);
    document.addEventListener('visibilitychange', onBack);
}

/**
 * Kalit bo'yicha ma'lumot. fetcher muvaffaqiyatda ma'lumotni, xatoda undefined qaytaradi.
 * tables — qaysi jadval o'zgarsa qayta yuklanadi.
 */
export function registerLive(key, fetcher, tables = []) {
    const e = getEntry(key);
    e.fetcher = fetcher;
    e.tables = tables;
    tables.forEach((t) => {
        if (!tableKeys.has(t)) tableKeys.set(t, new Set());
        tableKeys.get(t).add(key);
    });
    ensureRealtime(tables);
    return e;
}

/** Hooksiz olish (masalan, bir nechta manbani birlashtirish uchun) */
export function getLive(key, fetcher, tables) {
    const e = registerLive(key, fetcher, tables);
    if (e.data !== undefined && !e.fromStorage && Date.now() - e.at < STALE_MS) return Promise.resolve(e.data);
    return refresh(key);
}

/** O'zgartirishdan keyin (masalan, sharh qo'shilganda) qo'lda yangilash */
export function invalidateLive(key) {
    if (entries.has(key)) return refresh(key);
    return Promise.resolve();
}

/**
 * React hook: { data, loading, error }.
 * Saqlangan nusxa bo'lsa loading=false darhol — sahifa kutmasdan chiziladi,
 * yangi ma'lumot kelganda jimgina almashtiriladi.
 */
export function useLiveData(key, fetcher, tables = []) {
    const e = registerLive(key, fetcher, tables);
    const [state, setState] = useState(() => ({ key, data: e.data, failed: e.failed }));

    useEffect(() => {
        const entry = registerLive(key, fetcher, tables);
        const listener = (en) => setState({ key, data: en.data, failed: en.failed });
        entry.listeners.add(listener);
        listener(entry);
        if (entry.data === undefined || entry.fromStorage || Date.now() - entry.at > STALE_MS) {
            entry.failed = false;
            refresh(key);
        }
        return () => {
            entry.listeners.delete(listener);
        };
        // fetcher/tables har renderda yangi bo'lishi mumkin — kalit yetarli
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    // Kalit almashgan zahoti (masalan, boshqa mahsulot) eski kalit ma'lumoti ko'rsatilmaydi
    const cur = state.key === key ? state : { data: e.data, failed: e.failed };
    return { data: cur.data, loading: cur.data === undefined && !cur.failed, error: cur.failed && cur.data === undefined };
}
