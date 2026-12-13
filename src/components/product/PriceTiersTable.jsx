import React from 'react';
import { getPriceTiers, formatPriceUSD } from '../../utils/price';

/**
 * Optom narxlar jadvali: «1–9 dona — $9.00», «10–29 dona — $8.10», «30+ dona — $7.20».
 * Tanlangan miqdorga mos qator ajratib ko‘rsatiladi.
 */
export default function PriceTiersTable({ product, quantity, t }) {
    const tiers = getPriceTiers(product);
    if (tiers.length < 2) return null;

    const unit = product?.is_kg ? 'kg' : t('tierPcs') || 'dona';
    const fmtQty = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 3 });
    const q = Number(quantity) || 0;
    let activeIdx = 0;
    tiers.forEach((tier, i) => {
        if (q >= tier.min) activeIdx = i;
    });

    return (
        <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2.5 text-sm">
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-gray-700">
                {t('wholesalePrices') || 'Optom narxlar'}
            </p>
            <ul className="space-y-0.5">
                {tiers.map((tier, i) => {
                    const range =
                        tier.max === Infinity
                            ? `${fmtQty(tier.min)}+ ${unit}`
                            : `${fmtQty(tier.min)}–${fmtQty(tier.max)} ${unit}`;
                    const active = i === activeIdx;
                    return (
                        <li
                            key={tier.min}
                            className={`flex items-center justify-between rounded-lg px-2.5 py-1 transition-colors ${
                                active ? 'bg-white shadow-sm ring-1 ring-blue-200' : ''
                            }`}
                        >
                            <span className={active ? 'font-semibold text-gray-900' : 'text-gray-600'}>{range}</span>
                            <span className={`tabular-nums font-bold ${active ? 'text-primary' : 'text-gray-900'}`}>
                                {formatPriceUSD(tier.price)}
                                {product?.is_kg ? ' / kg' : ''}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
