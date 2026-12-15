import React, { useState, useEffect, useMemo } from 'react';
import { Heart, Star, ShoppingBag, Eye, Box } from 'lucide-react';
import { useApp } from '../../hooks/useApp';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatProductPriceDisplay, formatPriceUSD, lowestTierPrice } from '../../utils/price';
import { getOptimizedImageUrl, imgFallbackTo } from '../../utils/image';
import { useModelViewer } from '../../utils/modelViewer';
import { flyToCart } from '../../utils/flyToCart';

/** Tor kartada (mobil 2 ustun, desktop 4 ustun + sidebar) bir qatorga sig‘adigan swatch soni */
const MAX_CARD_SWATCHES = 5;

const ProductCard = ({ product, onQuickView }) => {
    const { addToCart, setCurrentPage, toggleFavorite, isFavorite } = useApp();
    const { language, t, translateColor, swatchColor } = useLanguage();
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [isHovered, setIsHovered] = useState(false);
    useModelViewer(Boolean(product.model_3d_url));

    const images = product.images && product.images.length > 0 ? product.images : (product.image_url ? [product.image_url] : []);
    const hasMultipleImages = images.length > 1;

    // Faqat hover qilinganda rasm almashadi, aks holda 1-rasm turadi
    useEffect(() => {
        if (!hasMultipleImages || !isHovered) {
            setCurrentImageIndex(0);
            return;
        }
        const interval = setInterval(() => {
            setCurrentImageIndex((prev) => (prev + 1) % images.length);
        }, 1500);
        return () => clearInterval(interval);
    }, [images.length, isHovered, hasMultipleImages]);

    const favorite = isFavorite(product.id);
    const discountPercent = product.oldPrice
        ? Math.round((1 - product.price / product.oldPrice) * 100)
        : 0;
    const categoryName = product.categories?.[`name_${language}`] || product.categories?.name || (typeof product.category === 'object' ? (product.category?.[`name_${language}`] || product.category?.name) : product.category) || '';
    const productName = product[`name_${language}`] || product.name;
    const displayPrice = formatProductPriceDisplay(product.price, product);
    const tierLow = lowestTierPrice(product);

    /** Bir kartada ko‘rinadigan rang variantlari (swatch) — takrorlarsiz */
    const variantColors = useMemo(() => {
        const raw =
            Array.isArray(product.colors) && product.colors.length > 0
                ? product.colors
                : product.color
                  ? [product.color]
                  : [];
        return [...new Set(raw.map((c) => (c == null ? '' : String(c).trim())).filter(Boolean))];
    }, [product.colors, product.color]);

    const handleProductClick = () => {
        setCurrentPage('product', { product });
    };

    return (
        <div
            data-reveal
            data-product-id={product.id}
            className="group flex flex-col bg-white rounded-2xl shadow-[0_2px_12px_rgba(0,0,0,0.08)] hover:shadow-[0_20px_50px_rgba(5,77,59,0.15)] transition-all duration-400 overflow-hidden border border-gray-200 hover:border-primary/30 hover:-translate-y-1"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Image Container */}
            <div className="relative flex-shrink-0 aspect-[4/5] overflow-hidden cursor-pointer bg-gray-50" onClick={handleProductClick}>
                {/* Content: Image or 3D Model */}
                {product.model_3d_url && (isHovered || images.length === 0) ? (
                    <div className="w-full h-full relative">
                        <model-viewer
                            src={product.model_3d_url}
                            alt={productName}
                            auto-rotate
                            rotation-per-second="60deg"
                            interaction-prompt="none"
                            camera-controls
                            style={{ width: '100%', height: '100%', backgroundColor: '#f9fafb' }}
                            shadow-intensity="1"
                            environment-image="neutral"
                            exposure="1"
                        ></model-viewer>
                        {isHovered && (
                            <div className="absolute bottom-2 right-2 bg-black/60 text-white text-[9px] px-2.5 py-1 rounded-full backdrop-blur-md font-semibold">
                                3D
                            </div>
                        )}
                    </div>
                ) : hasMultipleImages ? (
                    <div className="relative w-full h-full overflow-hidden">
                        {images.map((imgSrc, idx) => {
                            // Faqat 1-rasm doim render bo'ladi. Qolganlari faqat hover bo'lganda yuklanadi
                            if (idx > 0 && !isHovered) return null;
                            
                            return (
                                <img
                                    key={idx}
                                    src={getOptimizedImageUrl(imgSrc, 400) || 'https://via.placeholder.com/400x500?text=No+Image'}
                                    srcSet={`${getOptimizedImageUrl(imgSrc, 400)} 400w, ${getOptimizedImageUrl(imgSrc, 800)} 800w`}
                                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"
                                    decoding="async"
                                    alt={`${productName} ${idx + 1}`}
                                    loading="lazy"
                                    className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ease-in-out group-hover:scale-105 ${
                                        idx === currentImageIndex ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'
                                    }`}
                                    onError={imgFallbackTo(imgSrc, 'https://placehold.co/400x500?text=No+Image')}
                                />
                            );
                        })}
                    </div>
                ) : (
                    <img
                        src={getOptimizedImageUrl(images[0], 400) || 'https://via.placeholder.com/400x500?text=No+Image'}
                        srcSet={`${getOptimizedImageUrl(images[0], 400)} 400w, ${getOptimizedImageUrl(images[0], 800)} 800w`}
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"
                                    decoding="async"
                        alt={productName}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                        onError={imgFallbackTo(images[0], 'https://placehold.co/400x500?text=No+Image')}
                    />
                )}

                {/* Badges row - chap ustun */}
                <div className="absolute top-3 left-3 z-20 flex flex-col gap-1.5 pointer-events-none [&_button]:pointer-events-auto">
                    {discountPercent > 0 && (
                        <span className="bg-red-500 text-white text-xs font-bold px-2.5 py-1 rounded-lg shadow-lg">
                            -{discountPercent}%
                        </span>
                    )}
                    {product.model_3d_url && !discountPercent && (
                        <div className="bg-primary text-white p-2 rounded-lg shadow-lg flex items-center gap-1 w-fit">
                            <Box size={12} className="flex-shrink-0" />
                            <span className="text-[10px] font-bold">3D</span>
                        </div>
                    )}
                    {product.model_3d_url && discountPercent > 0 && (
                        <div className="bg-primary/95 text-white p-1.5 rounded-lg shadow-lg flex items-center gap-1 w-fit">
                            <Box size={10} />
                            <span className="text-[9px] font-bold">3D</span>
                        </div>
                    )}
                </div>

                {/* Mobil: sevimli — rasm burchagida, rasmni yopmaydi */}
                <button
                    type="button"
                    aria-label={favorite ? t('removeFromFavorites') : t('addToFavorites')}
                    onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(product.id);
                    }}
                    className={`md:hidden absolute top-2 right-2 z-20 w-8 h-8 rounded-full shadow-md flex items-center justify-center active:scale-95 transition-transform ${favorite ? 'bg-red-500 text-white' : 'bg-white/90 text-gray-600'}`}
                >
                    <Heart className={`w-4 h-4 ${favorite ? 'fill-current' : ''}`} />
                </button>

                {/* Quick Actions — md+ da hover bilan */}
                <div className="hidden md:flex absolute bottom-14 left-2 right-2 z-20 justify-center gap-2 md:opacity-0 md:group-hover:opacity-100 transition-all duration-300">
                    <button
                        type="button"
                        aria-label={favorite ? t('removeFromFavorites') : t('addToFavorites')}
                        onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(product.id);
                        }}
                        className={`p-2 rounded-lg shadow-lg hover:scale-105 transition-all ${favorite ? 'bg-red-500 text-white' : 'bg-white/95 backdrop-blur-sm text-gray-600 hover:text-primary'}`}
                    >
                        <Heart className={`w-3.5 h-3.5 ${favorite ? 'fill-current' : ''}`} />
                    </button>
                    <button
                        type="button"
                        aria-label={t('quickViewBtn')}
                        onClick={(e) => {
                            e.stopPropagation();
                            onQuickView ? onQuickView() : handleProductClick();
                        }}
                        className="p-2 bg-white/95 backdrop-blur-sm text-gray-600 hover:text-primary rounded-lg shadow-lg hover:scale-105 transition-all"
                    >
                        <Eye className="w-3.5 h-3.5" />
                    </button>
                </div>

                {/* Rasmlar karuseli indikatori (rang emas — faqat bir nechta rasm bo‘lsa) */}
                {hasMultipleImages && (
                    <div
                        className="hidden md:flex absolute bottom-16 left-0 right-0 justify-center gap-1.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300 z-20 pointer-events-none"
                        aria-hidden
                        title={t('productCardImageDotsHint')}
                    >
                        {images.map((_, i) => (
                            <div
                                key={i}
                                className={`w-1.5 h-1.5 rounded-full transition-all ${i === currentImageIndex ? 'bg-white scale-125' : 'bg-white/60'}`}
                            />
                        ))}
                    </div>
                )}

                {/* Mobil: savat — kichik dumaloq tugma */}
                <button
                    type="button"
                    aria-label={`${t('addToCart')}: ${productName}`}
                    onClick={(e) => {
                        e.stopPropagation();
                        addToCart(product);
                        flyToCart(e.currentTarget);
                    }}
                    className="md:hidden absolute bottom-2 right-2 z-20 w-9 h-9 rounded-full bg-primary text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform"
                >
                    <ShoppingBag className="w-4 h-4" />
                </button>

                {/* Savat — md+ da hover bilan chiqadi */}
                <div className="hidden md:block absolute bottom-0 left-0 right-0 z-20 p-2 md:translate-y-full md:group-hover:translate-y-0 transition-transform duration-300 bg-gradient-to-t from-black/50 to-transparent">
                    <button
                        type="button"
                        aria-label={`${t('addToCart')}: ${productName}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            addToCart(product);
                            flyToCart(e.currentTarget);
                        }}
                        className="w-full bg-primary text-white font-medium py-2 px-3 rounded-lg text-sm hover:bg-primary/90 flex items-center justify-center gap-1.5 transition-colors"
                    >
                        <ShoppingBag className="w-3.5 h-3.5 flex-shrink-0" />
                        {t('addToCart')}
                    </button>
                </div>
            </div>

            {/* Content - flex-1: Grid stretch bo'lganda kulrang fon qolgan joyni to'ldiradi */}
            <div className="flex-1 min-h-0 flex flex-col p-3 sm:p-4 md:p-5 bg-stone-200 border-t border-stone-300">
                {categoryName && (
                    <p
                        className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider sm:tracking-[0.15em] text-primary/80 mb-1 sm:mb-1.5 truncate"
                        title={categoryName}
                    >
                        {categoryName}
                    </p>
                )}
                <h3
                    className="font-display font-bold text-sm sm:text-base md:text-lg text-gray-900 mb-2 line-clamp-2 cursor-pointer hover:text-primary transition-colors leading-snug min-h-[2.5rem]"
                    onClick={handleProductClick}
                >
                    {productName}
                </h3>

                {/* Rang variantlari — dumaloq swatch (product_colors.hex_code bo‘yicha) */}
                {variantColors.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mb-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-1" role="list" aria-label={t('color') || 'Colors'}>
                            {variantColors.slice(0, MAX_CARD_SWATCHES).map((c) => (
                                <span
                                    key={c}
                                    role="listitem"
                                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 rounded-full border border-gray-300/90 shadow-inner ring-1 ring-black/5"
                                    style={{ backgroundColor: swatchColor(c) }}
                                    title={translateColor(c)}
                                />
                            ))}
                        </div>
                        {variantColors.length > MAX_CARD_SWATCHES ? (
                            <span className="text-[11px] font-semibold text-gray-500 shrink-0">+{variantColors.length - MAX_CARD_SWATCHES}</span>
                        ) : variantColors.length === 1 ? (
                            <span className="text-xs text-gray-500 truncate">{translateColor(variantColors[0])}</span>
                        ) : null}
                    </div>
                )}

                <div className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-1 pt-1 sm:pt-2">
                    <div className="flex flex-col gap-0.5">
                        <span className="font-bold text-base sm:text-lg text-gray-900">
                            {displayPrice}
                        </span>
                        {tierLow != null ? (
                            <span className="text-[11px] sm:text-xs font-semibold text-emerald-700">
                                {t('tierCardLabel') || 'Optom'}:{' '}
                                {language === 'uz'
                                    ? `${formatPriceUSD(tierLow)}${product.is_kg ? ' / kg' : ''} ${t('tierFrom') || 'dan'}`
                                    : `${t('tierFrom') || 'from'} ${formatPriceUSD(tierLow)}${product.is_kg ? ' / kg' : ''}`}
                            </span>
                        ) : null}
                        {product.oldPrice && (
                            <span className="text-sm text-gray-400 line-through">
                                {formatProductPriceDisplay(product.oldPrice, product)}
                            </span>
                        )}
                    </div>
                    {(product.rating > 0 || product.reviews > 0) && (
                        <div className="flex items-center gap-1 text-amber-500 shrink-0">
                            <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
                            <span className="text-xs sm:text-sm font-semibold text-gray-700">{product.rating || 0}</span>
                            {product.reviews > 0 && (
                                <span className="text-xs text-gray-400">({product.reviews})</span>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProductCard;
