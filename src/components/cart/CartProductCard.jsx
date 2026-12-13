import React, { useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { formatKg, hasKnownMasterPack, linePacking, unitKg } from '../../utils/price';
import { getOptimizedImageUrl, imgFallbackTo } from '../../utils/image';

const money = (n) =>
    `$${(Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const roundQty = (n) => Math.round(n * 1000) / 1000;

/** Miqdor: − [ son ] + (ixcham) */
function QtyStepper({ item, onChange }) {
    const step = item.is_kg ? 0.5 : 1;
    const min = item.is_kg ? 0.001 : 1;
    const [draft, setDraft] = useState(null);
    return (
        <div className="flex items-center h-8 rounded-lg border border-gray-200 bg-gray-50 overflow-hidden shrink-0">
            <button
                type="button"
                data-no-ripple
                onClick={() => onChange(Math.max(min, roundQty(item.quantity - step)))}
                disabled={item.quantity <= min}
                className="w-8 h-full flex items-center justify-center text-gray-600 hover:bg-white disabled:opacity-40"
                aria-label="-"
            >
                <Minus className="w-3.5 h-3.5" />
            </button>
            <input
                type="number"
                inputMode={item.is_kg ? 'decimal' : 'numeric'}
                min={min}
                step={item.is_kg ? 0.001 : 1}
                value={draft ?? item.quantity}
                onChange={(e) => {
                    setDraft(e.target.value);
                    const val = Number(String(e.target.value).replace(',', '.'));
                    if (Number.isFinite(val) && val >= min) onChange(item.is_kg ? val : Math.floor(val));
                }}
                onBlur={() => setDraft(null)}
                className={`${item.is_kg ? 'w-16' : 'w-12'} h-full text-center text-sm font-bold text-gray-900 bg-transparent outline-none tabular-nums`}
            />
            <button
                type="button"
                data-no-ripple
                onClick={() => onChange(roundQty(item.quantity + step))}
                className="w-8 h-full flex items-center justify-center text-gray-600 hover:bg-white"
                aria-label="+"
            >
                <Plus className="w-3.5 h-3.5" />
            </button>
        </div>
    );
}

/**
 * Savatdagi bitta mahsulot: barcha ranglari bitta ixcham kartada,
 * har rang — alohida miqdor qatori; savatda yo'q ranglarni shu yerdan qo'shish mumkin.
 */
export default function CartProductCard({
    items,
    language,
    t,
    translateColor,
    swatchColor,
    cartUnitPrice,
    updateQuantity,
    removeFromCart,
    addToCart,
    isAdmin,
    adminLinePrices,
    setAdminLinePrices,
    parseAdminUnitPrice,
}) {
    const first = items[0];
    const name = first[`name_${language}`] || first.name || '';
    const unitLabel = first.is_kg ? 'kg' : (t('pcs') || 'dona');
    const totalQty = roundQty(items.reduce((s, it) => s + (Number(it.quantity) || 0), 0));
    const unitOf = (it) => (isAdmin ? parseAdminUnitPrice(adminLinePrices[it.cartItemId], it) : cartUnitPrice(it));
    const productTotal = items.reduce((s, it) => s + unitOf(it) * (Number(it.quantity) || 0), 0);
    const catalogUnit = cartUnitPrice(first);
    const saved = !isAdmin && first.price > 0 ? Math.round((1 - catalogUnit / first.price) * 100) : 0;

    const pack = items.reduce(
        (acc, it) => {
            const p = linePacking(it, it.quantity);
            if (p.any) acc.any = true;
            acc.netto += p.netto;
            acc.brutto += p.smallBrutto;
            return acc;
        },
        { netto: 0, brutto: 0, any: false }
    );
    const hasWeight = unitKg(first?.netto_kg) > 0 || unitKg(first?.brutto_kg) > 0 || unitKg(first?.master_box_kg) > 0;

    const inCart = new Set(items.map((it) => String(it.selectedColor || it.color || '')));
    const allColors = Array.isArray(first.colors) ? first.colors.filter(Boolean) : [];
    const missingColors = allColors.filter((c) => !inCart.has(String(c)));
    const [showAdd, setShowAdd] = useState(false);

    const baseProduct = () => {
        const { quantity, selectedColor, cartItemId, ...rest } = first;
        return rest;
    };

    return (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm hover:border-gray-200 transition-colors p-3 sm:p-4">
            {/* Sarlavha */}
            <div className="flex gap-3">
                <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded-lg overflow-hidden bg-gray-50">
                    {first.images && first.images.length > 0 ? (
                        <img
                            src={getOptimizedImageUrl(first.images[0], 160)}
                            onError={imgFallbackTo(first.images[0])}
                            loading="lazy"
                            decoding="async"
                            alt={name}
                            className="w-full h-full object-cover"
                        />
                    ) : null}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-snug line-clamp-1 m-0">{name}</h3>
                        <button
                            type="button"
                            onClick={() => items.forEach((it) => removeFromCart(it.cartItemId))}
                            className="text-gray-400 hover:text-red-500 p-1 -m-1 shrink-0"
                            title={t('remove') || "O'chirish"}
                            aria-label={t('remove') || "O'chirish"}
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500 mt-0.5">
                        {first.size && String(first.size).trim() !== String(name).trim() ? (
                            <span className="font-semibold text-primary">{first.size}</span>
                        ) : null}
                        {first.categories?.name ? (
                            <span>{first.categories?.[`name_${language}`] || first.categories?.name}</span>
                        ) : null}
                        {hasWeight ? (
                            <span
                                className={`rounded px-1 py-px text-[10px] font-bold ring-1 ${
                                    hasKnownMasterPack(first)
                                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                        : 'bg-amber-50 text-amber-800 ring-amber-200'
                                }`}
                            >
                                {hasKnownMasterPack(first) ? t('cartExact') : t('cartUncertain')}
                            </span>
                        ) : null}
                    </div>
                    <div className="mt-1 text-sm tabular-nums">
                        <span className="font-bold text-primary">{money(catalogUnit)}</span>
                        <span className="text-gray-500"> / {unitLabel}</span>
                        {saved > 0 ? (
                            <span className="ml-2 text-xs font-semibold text-emerald-600">−{saved}%</span>
                        ) : null}
                    </div>
                </div>
            </div>

            {/* Ranglar bo'yicha miqdor */}
            <div className="mt-3 divide-y divide-gray-100 rounded-lg border border-gray-100 bg-gray-50/60">
                {items.map((it) => {
                    const color = it.selectedColor || it.color;
                    const unit = unitOf(it);
                    return (
                        <div key={it.cartItemId} className="flex items-center gap-2 sm:gap-3 px-2.5 py-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                                {color ? (
                                    <>
                                        <span
                                            className="w-4 h-4 rounded-full ring-1 ring-black/10 shrink-0"
                                            style={{ backgroundColor: swatchColor(color) }}
                                        />
                                        <span className="text-sm text-gray-800 truncate">{translateColor(color)}</span>
                                    </>
                                ) : (
                                    <span className="text-sm text-gray-500">{t('quantity') || 'Miqdor'}</span>
                                )}
                            </div>
                            <QtyStepper item={it} onChange={(q) => updateQuantity(it.cartItemId, q)} />
                            {isAdmin ? (
                                <label className="flex items-center gap-0.5 shrink-0">
                                    <span className="text-xs font-bold text-primary">$</span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        inputMode="decimal"
                                        value={adminLinePrices[it.cartItemId] ?? ''}
                                        onChange={(e) =>
                                            setAdminLinePrices((prev) => ({ ...prev, [it.cartItemId]: e.target.value }))
                                        }
                                        className="w-16 h-8 text-right text-sm font-bold text-primary border border-amber-200 rounded-md px-1.5 bg-amber-50/60 focus:outline-none focus:ring-2 focus:ring-amber-400"
                                        aria-label={t('price') || 'Narx'}
                                    />
                                </label>
                            ) : null}
                            <span className="w-20 text-right text-sm font-semibold text-gray-900 tabular-nums shrink-0">
                                {money(unit * (Number(it.quantity) || 0))}
                            </span>
                            {items.length > 1 ? (
                                <button
                                    type="button"
                                    onClick={() => removeFromCart(it.cartItemId)}
                                    className="text-gray-300 hover:text-red-500 p-1 -mr-1 shrink-0"
                                    aria-label={t('remove') || "O'chirish"}
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            ) : (
                                <span className="w-5 shrink-0" />
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Boshqa rang qo'shish */}
            {missingColors.length > 0 ? (
                <div className="mt-2">
                    {showAdd ? (
                        <div className="flex flex-wrap gap-1.5">
                            {missingColors.map((c) => (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => addToCart(baseProduct(), 1, c)}
                                    className="inline-flex items-center gap-1.5 h-7 pl-1.5 pr-2.5 rounded-full border border-gray-200 bg-white text-xs text-gray-700 hover:border-primary hover:text-primary"
                                >
                                    <span
                                        className="w-3.5 h-3.5 rounded-full ring-1 ring-black/10"
                                        style={{ backgroundColor: swatchColor(c) }}
                                    />
                                    {translateColor(c)}
                                    <Plus className="w-3 h-3" />
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={() => setShowAdd(false)}
                                className="h-7 px-2 text-xs text-gray-400 hover:text-gray-600"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setShowAdd(true)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            {t('cartAddColor')} ({missingColors.length})
                        </button>
                    )}
                </div>
            ) : null}

            {/* Pastki qator: jami */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-gray-500 tabular-nums">
                <span>
                    {pack.any ? (
                        <>
                            {t('cartNetto')}: {formatKg(pack.netto)} kg
                            <span className="mx-1 text-gray-300">·</span>
                            {t('cartBrutto')}: {formatKg(pack.brutto)} kg
                        </>
                    ) : null}
                </span>
                <span className="text-sm text-gray-600">
                    {totalQty} {unitLabel}
                    <span className="mx-1.5 text-gray-300">·</span>
                    <span className="font-bold text-gray-900">{money(productTotal)}</span>
                </span>
            </div>
        </div>
    );
}
