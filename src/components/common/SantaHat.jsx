import React from 'react';

/** Logotip ustidagi qizil qorbobo qalpoqchasi (joylashuvi className orqali) */
export default function SantaHat({ className = '' }) {
    return (
        <svg viewBox="0 0 64 48" className={className} aria-hidden="true" data-santa-hat>
            <path d="M9 37C10 18 22 4 36 5c11 1 18 10 20 22-5-5-9-7-12-7 4 5 6 11 6 17z" fill="#d3202f" />
            <path d="M44 20c4 5 6 11 6 17H38c1-7 2-12 6-17z" fill="#a81522" />
            <path d="M17 31c2-10 8-18 16-21" fill="none" stroke="#f0606b" strokeWidth="2.5" strokeLinecap="round" />
            <rect x="4" y="33" width="51" height="12" rx="6" fill="#fff" stroke="#cbd5e1" strokeWidth="1.5" />
            <circle cx="56" cy="28" r="6.5" fill="#fff" stroke="#cbd5e1" strokeWidth="1.5" />
        </svg>
    );
}
