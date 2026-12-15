// ==========================================
// Savatga qo'shilganda tugmadan savat belgisiga «uchar yulduz».
// Yetib borganda CART_STAR_LANDED hodisasi chiqadi — Header savatni «sakratadi».
// ==========================================

export const CART_STAR_LANDED = 'cart-star-landed';

const FLIGHT_MS = 850;
const FADE_MS = 450;
let flying = 0;

export const isCartStarFlying = () => flying > 0;

function drawStar(ctx, x, y, r, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const rad = i % 2 ? r * 0.45 : r;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
}

/** @param {Element} fromEl bosilgan tugma */
export function flyToCart(fromEl) {
    const target = document.querySelector('[data-cart-target]');
    if (!fromEl || !target) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const from = fromEl.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!from.width || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.dataset.cartStar = '';
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:10000';
    ctx.scale(dpr, dpr);
    document.body.appendChild(canvas);

    const x0 = from.left + from.width / 2;
    const y0 = from.top + from.height / 2;
    const sparks = [];
    const started = performance.now();
    let prev = started;
    let landed = false;
    flying += 1;

    const land = () => {
        if (landed) return;
        landed = true;
        flying -= 1;
        window.dispatchEvent(new Event(CART_STAR_LANDED));
    };

    const addSpark = (x, y, speed, life) => {
        const a = Math.random() * Math.PI * 2;
        sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 1.5 + Math.random() * 2.5, life, age: 0, a });
    };

    const frame = (now) => {
        const dt = Math.min((now - prev) / 1000, 0.05);
        prev = now;
        const t = Math.min((now - started) / FLIGHT_MS, 1);
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

        // Savat joyi har kadrda o'lchanadi: uchish paytida sahifa siljishi mumkin
        const to = target.getBoundingClientRect();
        const x1 = to.left + to.width / 2;
        const y1 = to.top + to.height / 2;
        const cx = (x0 + x1) / 2 - (x1 - x0) * 0.15;
        const cy = Math.max(20, Math.min(y0, y1) - 60);
        const at = (p) => {
            const q = 1 - p;
            return [q * q * x0 + 2 * q * p * cx + p * p * x1, q * q * y0 + 2 * q * p * cy + p * p * y1];
        };

        if (t < 1) {
            const e = t * t * (3 - 2 * t);
            // Dum: boshidan oxiriga so'nib boruvchi iz
            for (let i = 14; i > 0; i--) {
                const [ax, ay] = at(Math.max(0, e - i * 0.016));
                const [bx, by] = at(Math.max(0, e - (i - 1) * 0.016));
                ctx.beginPath();
                ctx.moveTo(ax, ay);
                ctx.lineTo(bx, by);
                ctx.lineCap = 'round';
                ctx.lineWidth = 7 * (1 - i / 15);
                ctx.strokeStyle = `rgba(225, 170, 30, ${0.65 * (1 - i / 15)})`;
                ctx.stroke();
            }
            const [x, y] = at(e);
            addSpark(x, y, 30, 0.45);
            ctx.shadowColor = 'rgba(245, 190, 40, 0.9)';
            ctx.shadowBlur = 16 * dpr;
            drawStar(ctx, x, y, 15 - 5 * e, t * Math.PI * 3, '#f2b91f');
            ctx.shadowBlur = 0;
            drawStar(ctx, x, y, 7 - 2.5 * e, t * Math.PI * 3, '#fff3c4');
        } else if (!landed) {
            land();
            for (let i = 0; i < 16; i++) addSpark(x1, y1, 60 + Math.random() * 70, FADE_MS / 1000);
        }

        sparks.forEach((s) => {
            s.age += dt;
            if (s.age >= s.life) return;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            ctx.globalAlpha = 1 - s.age / s.life;
            drawStar(ctx, s.x, s.y, s.r * 1.4, s.a, '#e3ac1c');
            ctx.globalAlpha = 1;
        });

        if (now - started < FLIGHT_MS + FADE_MS + 100) requestAnimationFrame(frame);
        else canvas.remove();
    };
    requestAnimationFrame(frame);

    // Oyna yashirilsa rAF to'xtaydi — baribir tozalanadi
    setTimeout(() => {
        land();
        canvas.remove();
    }, FLIGHT_MS + FADE_MS + 1500);
}
