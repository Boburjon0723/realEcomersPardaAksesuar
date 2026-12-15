import React, { useEffect, useRef, useState } from 'react';

// Qishki bezak: shu vaqtgacha qor yog'adi, keyin o'zi o'chadi (Toshkent vaqti, UTC+5).
// Keyingi qishda qayta yoqish uchun faqat shu ikki sanani o'zgartirish kifoya.
const SNOW_START = Date.parse('2026-12-01T00:00:00+05:00');
const SNOW_END = Date.parse('2027-03-01T00:00:00+05:00'); // 28-fevral oxirigacha

const isSnowSeason = (now = Date.now()) => now >= SNOW_START && now < SNOW_END;

const random = (min, max) => min + Math.random() * (max - min);

const SPRITE = 64;

function createCanvas() {
    const c = document.createElement('canvas');
    c.width = SPRITE;
    c.height = SPRITE;
    return c;
}

/** Olti qirrali qor parchasi. Och havorang — sahifaning oq fonida ham ko'rinadi */
function createCrystal() {
    const c = createCanvas();
    const ctx = c.getContext('2d');
    ctx.translate(SPRITE / 2, SPRITE / 2);
    ctx.strokeStyle = '#a3c4e3';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 6; arm++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -28);
        ctx.moveTo(-8, -25);
        ctx.lineTo(0, -16);
        ctx.lineTo(8, -25);
        ctx.stroke();
        ctx.rotate(Math.PI / 3);
    }
    return c;
}

/** Uzoqdagi mayda qor: yumshoq dog' */
function createDot() {
    const c = createCanvas();
    const ctx = c.getContext('2d');
    const m = SPRITE / 2;
    const g = ctx.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, 'rgba(176, 205, 232, 1)');
    g.addColorStop(0.5, 'rgba(186, 212, 236, 0.8)');
    g.addColorStop(1, 'rgba(186, 212, 236, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SPRITE, SPRITE);
    return c;
}

function SnowCanvas() {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!ctx) return undefined;

        const crystal = createCrystal();
        const dot = createDot();
        let width = 0;
        let height = 0;
        let flakes = [];
        let raf = 0;
        let last = 0;

        const createFlake = (anywhere) => {
            const isCrystal = Math.random() < 0.55;
            const r = isCrystal ? random(5, 9) : random(2, 4);
            return {
                x: random(0, width),
                y: anywhere ? random(0, height) : -r * 2,
                r,
                sprite: isCrystal ? crystal : dot,
                angle: random(0, Math.PI),
                spin: random(-0.6, 0.6),
                speed: 18 + r * random(4, 6), // px/soniya: kattasi tezroq
                sway: random(8, 26),
                phase: random(0, Math.PI * 2),
                freq: random(0.4, 1),
                alpha: random(0.55, 0.95),
            };
        };

        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            // Telefonda kamroq — batareya va tezlik uchun
            const count = Math.round(Math.min(70, Math.max(24, width / 20)));
            while (flakes.length < count) flakes.push(createFlake(true));
            flakes.length = count;
        };

        const frame = (now) => {
            const dt = Math.min((now - last) / 1000, 0.05);
            last = now;
            ctx.clearRect(0, 0, width, height);
            flakes.forEach((f, i) => {
                f.y += f.speed * dt;
                f.phase += f.freq * dt;
                f.angle += f.spin * dt;
                if (f.y - f.r > height || f.x > width + 30) {
                    flakes[i] = createFlake(false);
                    return;
                }
                ctx.globalAlpha = f.alpha;
                ctx.save();
                ctx.translate(f.x + Math.sin(f.phase) * f.sway, f.y);
                ctx.rotate(f.angle);
                ctx.drawImage(f.sprite, -f.r, -f.r, f.r * 2, f.r * 2);
                ctx.restore();
            });
            raf = requestAnimationFrame(frame);
        };

        const start = () => {
            cancelAnimationFrame(raf);
            if (document.hidden) return;
            last = performance.now();
            raf = requestAnimationFrame(frame);
        };

        resize();
        start();
        window.addEventListener('resize', resize);
        document.addEventListener('visibilitychange', start);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', resize);
            document.removeEventListener('visibilitychange', start);
        };
    }, []);

    // z-[25]: kontent ustida, lekin menyu, aloqa tugmalari va modal oynalar ostida
    return (
        <canvas
            ref={canvasRef}
            data-snowfall
            aria-hidden="true"
            className="fixed inset-0 w-full h-full pointer-events-none z-[25] print:hidden"
        />
    );
}

/** Muddatli qor: mavsum tugasa yoki «harakatni kamaytirish» yoqilgan bo'lsa ko'rinmaydi */
export default function Snowfall() {
    const [active, setActive] = useState(false);

    useEffect(() => {
        const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
        const check = () => setActive(isSnowSeason() && !motion?.matches);
        check();
        // Sahifa ochiq turganda muddat tugasa ham o'chadi
        const timer = setInterval(check, 60 * 1000);
        motion?.addEventListener?.('change', check);
        return () => {
            clearInterval(timer);
            motion?.removeEventListener?.('change', check);
        };
    }, []);

    return active ? <SnowCanvas /> : null;
}
