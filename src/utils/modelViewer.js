import { useEffect } from 'react';

/**
 * Google <model-viewer> (~250 KB gzip) avval index.html da HAR sahifada yuklanardi.
 * Endi faqat 3D modeli bor mahsulot ko'rsatilganda bir marta yuklanadi.
 */
const MODEL_VIEWER_SRC = 'https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js';
let loading = null;

export function ensureModelViewer() {
    if (typeof window === 'undefined') return Promise.resolve();
    if (window.customElements?.get('model-viewer')) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.type = 'module';
        s.src = MODEL_VIEWER_SRC;
        s.onload = () => resolve();
        s.onerror = (e) => {
            loading = null; // keyingi safar qayta urinish
            reject(e);
        };
        document.head.appendChild(s);
    });
    return loading;
}

/** enabled true bo'lganda kutubxonani yuklaydi */
export function useModelViewer(enabled) {
    useEffect(() => {
        if (enabled) ensureModelViewer().catch(() => {});
    }, [enabled]);
}
