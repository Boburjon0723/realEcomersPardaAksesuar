// ==========================================
// Global animatsiyalar: tugma bosilganda to'lqin (ripple)
// va pastga aylantirganda bo'limlar/kartochkalarning silliq paydo bo'lishi.
// Komponentlarga tegmasdan butun saytga ishlaydi.
// ==========================================

const reducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const RIPPLE_TARGET = 'button:not(:disabled):not([data-no-ripple]), [role="button"]:not([aria-disabled="true"]):not([data-no-ripple]), a.btn';

function initRipple() {
    document.addEventListener(
        'pointerdown',
        (e) => {
            if (e.button !== 0 || reducedMotion()) return;
            const el = e.target.closest?.(RIPPLE_TARGET);
            if (!el) return;
            const rect = el.getBoundingClientRect();
            // Juda kichik yoki ko'rinmas elementlarga emas
            if (rect.width < 16 || rect.height < 16) return;
            const style = getComputedStyle(el);
            if (style.position === 'static') el.classList.add('ripple-host-rel');
            // To'lqin alohida qatlamda kesiladi — tugmaning o'zida overflow:hidden yo'q,
            // shuning uchun tashqariga chiqqan belgilar (savat soni) kesilmaydi
            const layer = document.createElement('span');
            layer.className = 'ripple-layer';
            layer.setAttribute('aria-hidden', 'true');
            const size = Math.max(rect.width, rect.height) * 2;
            const dot = document.createElement('span');
            dot.className = 'ripple-dot';
            dot.style.width = dot.style.height = `${size}px`;
            dot.style.left = `${e.clientX - rect.left - size / 2}px`;
            dot.style.top = `${e.clientY - rect.top - size / 2}px`;
            layer.appendChild(dot);
            el.appendChild(layer);
            const remove = () => layer.remove();
            dot.addEventListener('animationend', remove, { once: true });
            setTimeout(remove, 900);
        },
        { passive: true }
    );
}

// `main` ichidagi bo'limlar va mahsulot kartochkalari ekranga kirganda paydo bo'ladi.
// Faqat birinchi ko'rinishda ekrandan pastda turganlar — yuqoridagi kontent hech qachon «miltillamaydi».
const REVEAL_SELECTOR = 'main section, [data-reveal]';

function initReveal() {
    if (!('IntersectionObserver' in window) || !('MutationObserver' in window)) return;
    const seen = new WeakSet();
    let staggerBase = 0;
    let staggerCount = 0;

    const io = new IntersectionObserver(
        (entries) => {
            const now = performance.now();
            if (now - staggerBase > 120) {
                staggerBase = now;
                staggerCount = 0;
            }
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const el = entry.target;
                io.unobserve(el);
                // Bir vaqtda kirgan kartochkalar ketma-ket (to'lqin bo'lib) chiqadi
                const delay = Math.min(staggerCount++, 6) * 60;
                el.style.animationDelay = `${delay}ms`;
                el.classList.remove('reveal-pending');
                el.classList.add('reveal-in');
                const done = () => {
                    el.classList.remove('reveal-in');
                    el.style.animationDelay = '';
                };
                el.addEventListener('animationend', done, { once: true });
                setTimeout(done, 1200 + delay);
            });
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
    );

    const consider = (el) => {
        if (seen.has(el)) return;
        seen.add(el);
        if (el.closest('[data-no-reveal]')) return;
        const rect = el.getBoundingClientRect();
        if (rect.height === 0) return;
        if (rect.top < window.innerHeight * 0.92) return; // allaqachon ko'rinib turibdi
        el.classList.add('reveal-pending');
        io.observe(el);
    };

    const scan = (root) => {
        if (root.nodeType !== 1) return;
        if (root.matches?.(REVEAL_SELECTOR)) consider(root);
        root.querySelectorAll?.(REVEAL_SELECTOR).forEach(consider);
    };

    let queued = [];
    let raf = 0;
    const mo = new MutationObserver((mutations) => {
        mutations.forEach((m) => m.addedNodes.forEach((n) => queued.push(n)));
        if (raf) return;
        // Layout tayyor bo'lgach o'lchaymiz
        raf = requestAnimationFrame(() => {
            raf = 0;
            const nodes = queued;
            queued = [];
            nodes.forEach(scan);
        });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    scan(document.body);
}

let started = false;
export function initMotion() {
    if (started || typeof window === 'undefined') return;
    started = true;
    initRipple();
    if (!reducedMotion()) initReveal();
}
