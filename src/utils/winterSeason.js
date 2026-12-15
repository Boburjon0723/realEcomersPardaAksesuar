import { useEffect, useState } from 'react';

// Qishki bezaklar (qor va logotipdagi qalpoqcha) muddati, Toshkent vaqti (UTC+5).
// Keyingi qishda qayta yoqish uchun faqat shu ikki sanani o'zgartirish kifoya.
const WINTER_START = Date.parse('2026-12-01T00:00:00+05:00');
const WINTER_END = Date.parse('2027-03-01T00:00:00+05:00'); // 28-fevral oxirigacha

const isWinterSeason = (now = Date.now()) => now >= WINTER_START && now < WINTER_END;

/** Mavsum davom etyaptimi; sahifa ochiq turganda muddat tugasa ham yangilanadi */
export function useWinterSeason() {
    const [active, setActive] = useState(() => isWinterSeason());
    useEffect(() => {
        const timer = setInterval(() => setActive(isWinterSeason()), 60 * 1000);
        return () => clearInterval(timer);
    }, []);
    return active;
}
