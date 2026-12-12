import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';

// Lazy sahifa yuklanayotganini bildiruvchi kichik store (Suspense fallback yozadi)
let pending = 0;
const subs = new Set();
const emit = () => subs.forEach((fn) => fn());
const subscribe = (fn) => {
    subs.add(fn);
    return () => subs.delete(fn);
};
const getPending = () => pending > 0;

/** Suspense fallback ichida ishlatiladi: ko'rinib turgan vaqtda progress chizig'i o'sadi */
export function useRoutePending() {
    useEffect(() => {
        pending += 1;
        emit();
        return () => {
            pending -= 1;
            emit();
        };
    }, []);
}

/**
 * Sahifa o'tishida ekran tepasidagi ingichka chiziq:
 * sahifa kodi yuklanayotgan bo'lsa — sekin o'sadi, tayyor bo'lgach — to'lib, so'nadi.
 */
export default function RouteProgress() {
    const isPending = useSyncExternalStore(subscribe, getPending, () => false);
    const { pathname } = useLocation();
    const [state, setState] = useState('idle'); // idle | loading | done
    const [runId, setRunId] = useState(0);
    const first = useRef(true);
    const timer = useRef(null);

    useEffect(() => {
        clearTimeout(timer.current);
        if (isPending) {
            setState('loading');
            setRunId((n) => n + 1);
        } else if (state === 'loading') {
            setState('done');
            timer.current = setTimeout(() => setState('idle'), 500);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isPending]);

    // Sahifa kodi allaqachon yuklangan bo'lsa ham — qisqa «to'ldi» chizig'i (bosish sezilsin)
    useEffect(() => {
        if (first.current) {
            first.current = false;
            return undefined;
        }
        if (getPending()) return undefined;
        clearTimeout(timer.current);
        setState('done');
        setRunId((n) => n + 1);
        timer.current = setTimeout(() => setState('idle'), 500);
        return () => clearTimeout(timer.current);
    }, [pathname]);

    if (state === 'idle') return null;
    return <div key={runId} className="route-progress" data-state={state} aria-hidden="true" />;
}
