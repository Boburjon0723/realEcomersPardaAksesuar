// Rasmni Canvas yordamida siqish (frontend compression)
export const compressImage = async (file, maxWidth = 1200, quality = 0.8) => {
    return new Promise((resolve, reject) => {
        // Agar fayl turi rasm bo'lmasa, shunchaki o'zini qaytaramiz
        if (!file.type.startsWith('image/')) {
            resolve(file);
            return;
        }

        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob((blob) => {
                    if (blob) {
                        // Blob'ni File obyektiga o'girish
                        const compressedFile = new File([blob], file.name, {
                            type: 'image/jpeg',
                            lastModified: Date.now(),
                        });
                        resolve(compressedFile);
                    } else {
                        reject(new Error('Canvas toBlob failed'));
                    }
                }, 'image/jpeg', quality);
            };
            img.onerror = (err) => reject(err);
        };
        reader.onerror = (err) => reject(err);
    });
};

// Supabase Storage rasmini kerakli kenglikda olish.
// MUHIM: `/object/public/...?width=` — Supabase parametrni e'tiborsiz qoldiradi (to'liq rasm keladi).
// Kichraytirish faqat `/render/image/public/` endpointida ishlaydi.
const OBJECT_MARKER = '/storage/v1/object/public/';
const RENDER_MARKER = '/storage/v1/render/image/public/';

export const getOptimizedImageUrl = (url, width, quality = 75) => {
    if (!url) return '';
    const s = String(url);
    if (!s.includes('supabase.co')) return s;
    // SVG / GIF transform qilinmaydi
    if (/\.(svg|gif)(\?|#|$)/i.test(s)) return s;
    const isObject = s.includes(OBJECT_MARKER);
    const isRender = s.includes(RENDER_MARKER);
    if (!isObject && !isRender) return s;
    const [base, query = ''] = s.split('?');
    const rendered = isObject ? base.replace(OBJECT_MARKER, RENDER_MARKER) : base;
    const params = new URLSearchParams(query);
    params.set('width', String(Math.max(1, Math.round(Number(width) || 800))));
    params.set('quality', String(quality));
    // Faqat width berilsa Supabase standart «cover» rejimida balandlikni saqlab, rasmni kesib yuboradi
    // (960×1280 → 400×1280 tasma). «contain» — proporsiya saqlanadi (400×533).
    params.set('resize', 'contain');
    return `${rendered}?${params.toString()}`;
};

/**
 * <img onError> uchun: kichraytirilgan rasm ochilmasa (masalan transform limiti) — asl manzilga bir marta qaytadi.
 */
export const imgFallbackTo = (originalUrl, finalFallback = '/favicon.svg') => (e) => {
    const img = e.currentTarget;
    if (!img) return;
    if (img.dataset.fallbackStep === '2') return;
    if (img.dataset.fallbackStep !== '1' && originalUrl && img.src !== originalUrl) {
        img.dataset.fallbackStep = '1';
        img.removeAttribute('srcset');
        img.src = originalUrl;
        return;
    }
    img.dataset.fallbackStep = '2';
    img.removeAttribute('srcset');
    if (finalFallback) img.src = finalFallback;
};
