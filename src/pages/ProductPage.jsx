import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Star, Minus, Plus, Heart, ShieldCheck, ArrowLeft, CheckCircle, X, ShoppingCart, RotateCw, Share2 } from 'lucide-react';
import { useApp } from '../hooks/useApp';
import { useLanguage } from '../contexts/LanguageContext';
import PageMeta from '../components/common/PageMeta';
import Breadcrumb from '../components/common/Breadcrumb';
import ProductGallery from '../components/product/ProductGallery';
import ThreeSixtyViewer from '../components/product/ThreeSixtyViewer';
import { getAllColors } from '../services/supabase/products';
import { useProductLive } from '../hooks/useLiveStore';
import { getPreviousPath, setLastViewedProduct } from '../utils/scrollMemory';
import { supabase } from '../supabaseClient';
import { getShareableUrl } from '../utils/siteUrl';
import { formatProductPriceDisplay, getPriceTiers, tierUnitPrice } from '../utils/price';
import PriceTiersTable from '../components/product/PriceTiersTable';
import { isWholesaleSite } from '../utils/siteMode';
import { Box } from 'lucide-react';
import { useModelViewer } from '../utils/modelViewer';
import { flyToCart } from '../utils/flyToCart';

/** Sharhda ko'rinadigan ism — bazaga yoziladi, auth.users ochiq view talab qilmaydi */
function reviewerPublicName(user) {
    if (!user) return 'Foydalanuvchi'
    const meta = user.user_metadata?.full_name || user.user_metadata?.name
    if (meta && String(meta).trim()) return String(meta).trim().slice(0, 120)
    const em = user.email
    if (em && String(em).includes('@')) return String(em).split('@')[0].slice(0, 120)
    return 'Foydalanuvchi'
}

const applyColorTo3DModel = (modelViewer, selectedColor, colorMap) => {
    if (!modelViewer?.model?.materials || !selectedColor || !colorMap[selectedColor]) return;
    const hexColor = colorMap[selectedColor];
    const r = parseInt(hexColor.slice(1, 3), 16) / 255;
    const g = parseInt(hexColor.slice(3, 5), 16) / 255;
    const b = parseInt(hexColor.slice(5, 7), 16) / 255;
    const color = [r, g, b, 1.0];
    modelViewer.model.materials.forEach(material => {
        material.pbrMetallicRoughness?.setBaseColorFactor(color);
    });
};

const ProductPage = () => {
    const { productId } = useParams();
    const { navigate, selectedProduct, setSelectedProduct, currentUser, addToCart, setCurrentPage, setSelectedCategory, addToRecentlyViewed, toggleFavorite, isFavorite, settings } = useApp();
    useModelViewer(Boolean(selectedProduct?.model_3d_url));
    // Mahsulot brauzerda saqlanadi va CRM'da narx/ombor o'zgarsa sahifa realtime yangilanadi.
    // Kartochkadan kelganda (selectedProduct) darhol ko'rsatiladi, yangisi orqada keladi.
    const productLive = useProductLive(productId);
    const liveProduct = productLive.data;
    useEffect(() => {
        if (liveProduct && String(liveProduct.id) === String(productId)) setSelectedProduct(liveProduct);
    }, [liveProduct, productId, setSelectedProduct]);
    const hasCurrent = String(selectedProduct?.id) === String(productId);
    // Do'kondan kelingan bo'lsa — tarixda orqaga: ro'yxat avvalgi joyidan ochiladi
    const goBackToShop = () => {
        if (getPreviousPath() === '/shop' && window.history.state?.idx > 0) navigate(-1);
        else setCurrentPage('shop');
    };
    // null — mahsulot o'chirilgan/topilmadi; error — tarmoq xatosi va saqlangan nusxa yo'q
    const loadError = !productId || liveProduct === null || (!hasCurrent && productLive.error);
    const loadingProduct = !loadError && !hasCurrent;
    const { language, t, translateColor, swatchColor } = useLanguage();
    const [quantity, setQuantity] = useState(1);
    const [activeTab, setActiveTab] = useState('description');
    const [reviews, setReviews] = useState([]);
    const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
    const [submitStatus, setSubmitStatus] = useState('idle'); // idle, submitting, success, error
    const [notification, setNotification] = useState({ show: false, message: '', type: 'success' });
    const [selectedColor, setSelectedColor] = useState(null);
    const [bulkQuantities, setBulkQuantities] = useState({});
    const [viewMode, setViewMode] = useState(selectedProduct?.model_3d_url ? '3d' : 'image');
    const colorsKey = (selectedProduct?.colors || []).join('|');
    const [, setShareCopied] = useState(false);
    const [colorMap, setColorMap] = useState({});

    const modelViewerRef = React.useRef(null);
    const selectedColorRef = React.useRef(null);
    const colorMapRef = React.useRef({});

    React.useEffect(() => {
        selectedColorRef.current = selectedColor;
        colorMapRef.current = colorMap;
    }, [selectedColor, colorMap]);

    React.useEffect(() => {
        if (selectedProduct?.id) addToRecentlyViewed(selectedProduct.id);
    }, [selectedProduct?.id, addToRecentlyViewed]);

    // Ro'yxatga orqaga qaytilganda shu mahsulot kartochkasi ajratib ko'rsatiladi
    useEffect(() => {
        if (productId) setLastViewedProduct(productId);
    }, [productId]);

    // title — sarlavha (masalan, «Savatga qo'shildi»); berilmasa umumiy «Bajarildi» / «Xatolik»
    const showNotification = (message, type = 'success', title = null) => {
        setNotification({ show: true, message, type, title });
        setTimeout(() => setNotification({ show: false, message: '', type: 'success' }), 5000);
    };

    const handleShare = async () => {
        const productName = selectedProduct?.[`name_${language}`] || selectedProduct?.name || '';
        const url = getShareableUrl();

        if (navigator.share) {
            try {
                await navigator.share({
                    title: productName,
                    text: productName,
                    url
                });
                showNotification(t('shareSuccess') || 'Ulashildi!', 'success');
            } catch (err) {
                if (err.name !== 'AbortError') {
                    copyToClipboard(url);
                }
            }
        } else {
            copyToClipboard(url);
        }
    };

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text).then(() => {
            setShareCopied(true);
            showNotification(t('linkCopied') || "Havola nusxalandi!", 'success');
            setTimeout(() => setShareCopied(false), 2000);
        }).catch(() => {
            const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(text)}`;
            window.open(tgUrl, '_blank', 'width=600,height=400');
        });
    };

    const fetchReviews = React.useCallback(async () => {
        const pid = selectedProduct?.id;
        if (!pid) {
            setReviews([]);
            return;
        }
        const idStr = String(pid);
        const { data, error } = await supabase
            .from('reviews')
            .select('*')
            .eq('product_id', idStr)
            .eq('status', 'approved')
            .order('created_at', { ascending: false });
        if (error) {
            console.error('[reviews] fetch', error);
            setReviews([]);
            return;
        }
        setReviews(data || []);
    }, [selectedProduct?.id]);

    React.useEffect(() => {
        const fetchColors = async () => {
            const result = await getAllColors();
            if (result.success) {
                const map = {};
                result.colors.forEach(c => map[c.name] = c.hex_code);
                setColorMap(map);
            }
        };
        fetchColors();

        if (selectedProduct?.id) {
            setReviews([]);
            fetchReviews();
            // Reset selected color and bulk quantities when product changes
            setSelectedColor(selectedProduct.colors?.[0] || selectedProduct.color || null);

            const initialBulk = {};
            if (selectedProduct.colors?.length > 0) {
                selectedProduct.colors.forEach(c => initialBulk[c] = 0);
            }
            setBulkQuantities(initialBulk);
            if (selectedProduct.model_3d_url) setViewMode('3d');
            else setViewMode('image');
        }
        // colors massivining o'zi emas, tarkibi — realtime yangilanishda tanlangan rang tushib ketmasin
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedProduct?.id, selectedProduct?.color, colorsKey, selectedProduct?.model_3d_url, fetchReviews]);

    // Update 3D model color when selectedColor changes or when model loads
    React.useEffect(() => {
        if (viewMode !== '3d' || !selectedColor || !colorMap[selectedColor]) return;
        const modelViewer = modelViewerRef.current || document.querySelector('model-viewer');
        if (!modelViewer) return;

        const apply = () => applyColorTo3DModel(modelViewer, selectedColorRef.current, colorMapRef.current);
        apply();
        modelViewer.addEventListener('load', apply);
        return () => modelViewer.removeEventListener('load', apply);
    }, [selectedColor, viewMode, colorMap]);

    // Dynamic Rating Calculation (selectedProduct hali null bo'lishi mumkin — loading / topilmadi)
    const averageRating = reviews.length > 0
        ? (reviews.reduce((acc, curr) => acc + curr.rating, 0) / reviews.length).toFixed(1)
        : (selectedProduct?.rating ?? 0);

    const reviewsCount = reviews.length > 0 ? reviews.length : (selectedProduct?.reviews ?? 0);

    const handleSubmitReview = async (e) => {
        e.preventDefault();

        if (!currentUser) {
            showNotification(t('loginToReview'), 'error');
            return;
        }

        setSubmitStatus('submitting');
        const { error } = await supabase.from('reviews').insert([
            {
                product_id: String(selectedProduct.id),
                user_id: currentUser.id,
                author_display_name: reviewerPublicName(currentUser),
                rating: reviewForm.rating,
                comment: reviewForm.comment,
                status: 'approved' // Set to approved by default as requested
            }
        ]);

        if (error) {
            console.error('Supabase Review Insert Error:', error);
            setSubmitStatus('error');
            showNotification(t('error') || 'Xatolik yuz berdi', 'error');
        } else {
            setSubmitStatus('success');
            setReviewForm({ rating: 5, comment: '' });
            fetchReviews(); // Refresh reviews immediately
            showNotification(t('reviewSubmitted'));
            setTimeout(() => setSubmitStatus('idle'), 5000);
        }
    };

    if (loadingProduct) {
        return (
            <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12 py-16 flex flex-col items-center justify-center min-h-[40vh]">
                <div className="animate-pulse rounded-2xl bg-gray-200 w-full max-w-3xl h-64 md:h-96 mb-8" />
                <p className="text-gray-500 text-sm">{/* t('loading') */}Yuklanmoqda…</p>
            </div>
        );
    }

    if (loadError || !selectedProduct) {
        return (
            <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12 py-16 text-center">
                <p className="text-gray-600 mb-4">{/* */}Mahsulot topilmadi.</p>
                <button type="button" onClick={() => setCurrentPage('shop')} className="text-primary font-semibold underline">
                    Do‘konga qaytish
                </button>
            </div>
        );
    }

    // Calculate price with discount (faqat optom saytda)
    const wholesaleMode = isWholesaleSite();
    const hasTiers = getPriceTiers(selectedProduct).length > 1;
    // Bosqich: yagona tanlovda — miqdor; bir nechta rangda — jami miqdor
    // Optom saytda rangi bir nechta bo'lsa — har rangga miqdor darhol ko'rsatiladi
    const bulkMode = wholesaleMode && selectedProduct.colors?.length > 1;
    const tierQty = bulkMode
        ? Object.values(bulkQuantities).reduce((s, v) => s + (Number(v) || 0), 0)
        : Number(quantity) || 0;
    const finalPrice = wholesaleMode && !hasTiers
        ? selectedProduct.priceRanges?.find(r => quantity >= r.min && quantity <= r.max)
        : null;
    const discount = finalPrice ? finalPrice.discount : 0;
    const priceWithDiscount = hasTiers
        ? tierUnitPrice(selectedProduct, Math.max(1, tierQty))
        : wholesaleMode
            ? selectedProduct.price * (1 - discount / 100)
            : selectedProduct.price;
    const tierSaving = hasTiers && priceWithDiscount < selectedProduct.price;
    const favorite = isFavorite(selectedProduct.id);

    const productName = selectedProduct?.[`name_${language}`] || selectedProduct?.name || t('shop');
    const categoryDisplayName = selectedProduct?.categories?.[`name_${language}`] || selectedProduct?.categories?.name || (typeof selectedProduct?.category === 'object' ? (selectedProduct.category?.[`name_${language}`] || selectedProduct.category?.name) : selectedProduct?.category);
    const categoryRawName = typeof selectedProduct?.categories?.name === 'string' ? selectedProduct?.categories?.name : (typeof selectedProduct?.category === 'object' ? selectedProduct.category?.name : selectedProduct?.category);

    const breadcrumbItems = [
        { label: t('home'), onClick: () => setCurrentPage('home') },
        { label: t('shop'), onClick: () => setCurrentPage('shop') },
        ...(categoryDisplayName && categoryRawName
            ? [{ label: categoryDisplayName, onClick: () => { setSelectedCategory({ category: categoryRawName }); setCurrentPage('shop'); } }]
            : []),
        { label: productName }
    ];

    return (
        <>
            <PageMeta title={productName} description={t('metaDescProduct')} siteName={settings?.site_name} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12 py-6 md:py-8 relative overflow-x-hidden">
            <Breadcrumb items={breadcrumbItems} />
            {/* Notification */}
            {notification.show && (
                <div className={`fixed top-20 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-50 animate-fade-in-up flex items-center p-4 rounded-xl shadow-2xl border ${notification.type === 'success'
                    ? 'bg-white border-green-100 text-green-800'
                    : 'bg-white border-red-100 text-red-800'
                    }`}>
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center mr-3 ${notification.type === 'success' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'
                        }`}>
                        {notification.type === 'success' ? <CheckCircle className="w-6 h-6" /> : <X className="w-6 h-6" />}
                    </div>
                    <div>
                        <p className="font-bold text-sm">{notification.title || (notification.type === 'success' ? t('notifyDone') || 'Bajarildi!' : t('error') || 'Xatolik')}</p>
                        <p className="text-xs opacity-80">{notification.message}</p>
                    </div>
                    <button
                        onClick={() => setNotification({ ...notification, show: false })}
                        className="ml-6 p-1 hover:bg-gray-100 rounded-full transition-colors"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}
            {/* Back Button */}
            <button
                onClick={goBackToShop}
                className="flex items-center text-sm text-gray-500 hover:text-primary mb-3 transition-colors"
            >
                <ArrowLeft className="w-4 h-4 mr-2" />
                {t('backToShop') || 'Back to Shop'}
            </button>

            <div className="bg-white rounded-2xl p-4 sm:p-5 lg:p-6 xl:p-8 shadow-sm border border-gray-100 overflow-hidden">
                <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-6 lg:gap-8 xl:gap-10 mb-8 md:mb-10 items-start">
                    {/* Gallery or 3D Viewer */}
                    <div className="relative group min-w-0 w-full max-w-lg mx-auto lg:max-w-none lg:mx-0">
                        {viewMode === '3d' && selectedProduct.model_3d_url ? (
                            <div className="w-full h-[400px] md:h-[520px] max-h-[70vh] rounded-2xl bg-gray-50 border border-gray-100 overflow-hidden relative">
                                <model-viewer
                                    ref={modelViewerRef}
                                    src={selectedProduct.model_3d_url}
                                    alt={selectedProduct[`name_${language}`] || selectedProduct.name || ''}
                                    auto-rotate
                                    camera-controls
                                    ar
                                    ar-modes="webxr scene-viewer quick-look"
                                    ar-scale="auto"
                                    touch-action="pan-y"
                                    style={{ width: '100%', height: '100%' }}
                                    shadow-intensity="1"
                                    environment-image="neutral"
                                    exposure="1"
                                ></model-viewer>
                                <button
                                    onClick={() => setViewMode('image')}
                                    className="absolute top-4 right-4 bg-white/80 backdrop-blur-md p-2 rounded-full shadow-lg hover:bg-white transition-all text-gray-600"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        ) : viewMode === '360' && selectedProduct.images?.length >= 5 ? (
                            <div className="w-full h-[400px] md:h-[520px] max-h-[70vh] rounded-2xl bg-gray-50 border border-gray-100 overflow-hidden relative">
                                <ThreeSixtyViewer
                                    images={selectedProduct.images}
                                    productName={selectedProduct[`name_${language}`] || selectedProduct.name || ''}
                                />
                                <button
                                    onClick={() => setViewMode('image')}
                                    className="absolute top-4 right-4 bg-white/80 backdrop-blur-md p-2 rounded-full shadow-lg hover:bg-white transition-all text-gray-600 z-10"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        ) : (
                            <>
                                <ProductGallery
                                    images={selectedProduct.images}
                                    productName={selectedProduct[`name_${language}`] || selectedProduct.name || ''}
                                />
                                <div className="absolute bottom-4 right-4 flex flex-col gap-2">
                                    {selectedProduct.model_3d_url && (
                                        <button
                                            onClick={() => setViewMode('3d')}
                                            className="bg-white/90 backdrop-blur-md px-6 py-3 rounded-xl shadow-xl hover:bg-white transition-all text-primary font-bold flex items-center gap-2 border border-primary/20 hover:scale-105 active:scale-95"
                                        >
                                            <Box className="w-5 h-5" />
                                            3D KO'RISH
                                        </button>
                                    )}
                                    {selectedProduct.images?.length >= 5 && (
                                        <button
                                            onClick={() => setViewMode('360')}
                                            className="bg-white/90 backdrop-blur-md px-6 py-3 rounded-xl shadow-xl hover:bg-white transition-all text-secondary font-bold flex items-center gap-2 border border-secondary/20 hover:scale-105 active:scale-95"
                                        >
                                            <RotateCw className="w-5 h-5 animate-spin-slow" />
                                            360° AYLANISH
                                        </button>
                                    )}
                                </div>
                            </>
                        )}
                    </div>

                    {/* Product Info — ixcham */}
                    <div className="min-w-0 w-full flex flex-col">
                        <div className="text-xs text-gray-500 mb-1 font-semibold uppercase tracking-wider">
                            {selectedProduct.categories?.[`name_${language}`] || selectedProduct.categories?.name || ''}
                        </div>

                        <h1 className="text-2xl sm:text-3xl font-display font-bold mb-2 text-gray-900 leading-tight break-words">
                            {selectedProduct[`name_${language}`] || selectedProduct.name || ''}
                        </h1>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-4 text-sm">
                            <div className="flex items-center gap-1.5">
                                <div className="flex items-center">
                                    {[...Array(5)].map((_, i) => (
                                        <Star
                                            key={i}
                                            className={`w-3.5 h-3.5 ${i < Math.floor(averageRating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`}
                                        />
                                    ))}
                                </div>
                                <span className="text-gray-500">{averageRating} ({reviewsCount})</span>
                            </div>
                            {selectedProduct.size && String(selectedProduct.size).trim() !== String(selectedProduct.name || '').trim() && (
                                <span className="text-xs font-bold uppercase tracking-wide text-secondary">
                                    <span className="opacity-60">{t('sku') || 'Kod'}: </span>{selectedProduct.size}
                                </span>
                            )}
                            <button
                                onClick={handleShare}
                                className="inline-flex items-center gap-1.5 text-gray-500 hover:text-primary transition-colors"
                                title={t('share') || 'Ulashish'}
                            >
                                <Share2 className="w-4 h-4 shrink-0" />
                                {t('share') || 'Ulashish'}
                            </button>
                        </div>

                        {/* Narx */}
                        <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-xl bg-gray-50 border border-gray-100 px-4 py-3">
                            <span className="text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums">
                                {formatProductPriceDisplay(priceWithDiscount, selectedProduct)}
                            </span>
                            {(discount > 0 || tierSaving) && (
                                <span className="text-base text-gray-400 line-through tabular-nums">
                                    {formatProductPriceDisplay(selectedProduct.price, selectedProduct)}
                                </span>
                            )}
                            {discount > 0 && (
                                <span className="text-sm font-semibold text-red-500">−{discount}%</span>
                            )}
                        </div>

                        <PriceTiersTable product={selectedProduct} quantity={Math.max(1, tierQty)} t={t} />

                        {bulkMode ? (
                            /* Bir nechta rang: har rangga miqdor — darhol ko'rinadi */
                            <div className="mb-5">
                                <div className="flex items-baseline justify-between mb-2">
                                    <span className="text-sm font-bold text-gray-800">{t('colorQuantity')}</span>
                                    <span className="text-xs text-gray-500">{selectedProduct.colors.length} {t('colorsCount') || 'rang'}</span>
                                </div>
                                <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white max-h-[22rem] overflow-y-auto">
                                    {selectedProduct.colors.map((color) => {
                                        const q = bulkQuantities[color];
                                        const n = q === '' || q === undefined ? 0 : Number(q) || 0;
                                        const setQ = (val) => setBulkQuantities((prev) => ({ ...prev, [color]: val }));
                                        return (
                                            <div
                                                key={color}
                                                className={`flex items-center gap-3 px-3 py-2 transition-colors ${n > 0 ? 'bg-primary/5' : ''}`}
                                            >
                                                <button
                                                    type="button"
                                                    data-no-ripple
                                                    onClick={() => setSelectedColor(color)}
                                                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                                                    title={translateColor(color)}
                                                >
                                                    <span
                                                        className={`w-5 h-5 rounded-full shrink-0 ring-1 ring-black/10 ${selectedColor === color ? 'ring-2 ring-primary ring-offset-1' : ''}`}
                                                        style={{ background: swatchColor(color) }}
                                                        aria-hidden
                                                    />
                                                    <span className={`text-sm truncate ${n > 0 ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                                                        {translateColor(color)}
                                                    </span>
                                                </button>
                                                <div className="flex items-center h-8 rounded-lg border border-gray-200 bg-gray-50 overflow-hidden shrink-0">
                                                    <button
                                                        type="button"
                                                        data-no-ripple
                                                        onClick={() => setQ(Math.max(0, n - 1))}
                                                        disabled={n <= 0}
                                                        className="w-8 h-full flex items-center justify-center text-gray-600 hover:bg-white disabled:opacity-40"
                                                        aria-label="-"
                                                    >
                                                        <Minus className="w-3.5 h-3.5" />
                                                    </button>
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        autoComplete="off"
                                                        aria-label={translateColor(color)}
                                                        value={q === '' ? '' : String(n)}
                                                        onChange={(e) => {
                                                            const digits = e.target.value.replace(/\D/g, '');
                                                            setQ(digits === '' ? '' : parseInt(digits, 10));
                                                        }}
                                                        onFocus={(e) => e.target.select()}
                                                        onBlur={() => { if (q === '' || q === undefined) setQ(0); }}
                                                        className="w-12 h-full text-center text-sm font-bold outline-none bg-transparent tabular-nums"
                                                    />
                                                    <button
                                                        type="button"
                                                        data-no-ripple
                                                        onClick={() => setQ(n + 1)}
                                                        className="w-8 h-full flex items-center justify-center text-gray-600 hover:bg-white"
                                                        aria-label="+"
                                                    >
                                                        <Plus className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="mt-3 flex items-center justify-between text-sm tabular-nums">
                                    <span className="text-gray-500">
                                        {t('total') || 'Jami'}: <span className="font-semibold text-gray-900">{tierQty} {selectedProduct.is_kg ? 'kg' : (t('pcs') || 'dona')}</span>
                                    </span>
                                    <span className="font-bold text-primary text-base">
                                        ${(priceWithDiscount * tierQty).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                </div>
                                <div className="mt-3 flex gap-3">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            let addedCount = 0;
                                            Object.entries(bulkQuantities).forEach(([color, qty]) => {
                                                const n = Number(qty) || 0;
                                                if (n > 0) {
                                                    addToCart(selectedProduct, n, color);
                                                    addedCount++;
                                                }
                                            });
                                            if (addedCount > 0) {
                                                flyToCart(e.currentTarget);
                                                showNotification(`${addedCount} ${t('itemsAddedToCart')}`, 'success', t('addedToCartTitle'));
                                                // Qayta bosilganda ikki marta qo'shilmasin
                                                setBulkQuantities(Object.fromEntries(selectedProduct.colors.map((c) => [c, 0])));
                                            } else {
                                                showNotification(t('selectAtLeastOneColor'), 'error');
                                            }
                                        }}
                                        disabled={tierQty <= 0}
                                        className="flex-1 min-h-[48px] bg-primary hover:bg-primary-dark text-white rounded-xl font-bold transition-all shadow-lg hover:shadow-primary/30 disabled:bg-gray-300 disabled:shadow-none flex items-center justify-center gap-2 px-4"
                                    >
                                        <ShoppingCart className="w-5 h-5 shrink-0" />
                                        <span className="truncate">{t('addSelectedToCart') || t('addToCart')}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => toggleFavorite(selectedProduct.id)}
                                        className={`w-12 h-12 shrink-0 flex items-center justify-center border rounded-xl transition-colors ${favorite ? 'border-red-200 bg-red-50 text-red-500' : 'border-gray-200 hover:border-primary hover:text-primary'}`}
                                        aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
                                    >
                                        <Heart className={`w-5 h-5 ${favorite ? 'fill-current' : ''}`} />
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Bitta rang tanlash */}
                                {(selectedProduct.colors?.length > 0 || selectedProduct.color) && (
                                    <div className="mb-4">
                                        <div className="text-sm font-bold text-gray-700 mb-2">
                                            {t('color') || 'Rang'}: <span className="text-secondary font-semibold">{translateColor(selectedColor || selectedProduct.color)}</span>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {(selectedProduct.colors?.length > 0 ? selectedProduct.colors : [selectedProduct.color]).map((color, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => setSelectedColor(color)}
                                                    className={`inline-flex items-center gap-2 h-9 pl-2 pr-3 rounded-full border text-xs font-semibold transition-all ${(selectedColor || selectedProduct.color) === color
                                                        ? 'border-primary bg-primary/5 text-primary'
                                                        : 'border-gray-200 bg-white text-gray-600 hover:border-primary/40'
                                                        }`}
                                                >
                                                    <span className="w-4 h-4 rounded-full shrink-0 ring-1 ring-black/10" style={{ background: swatchColor(color) }} aria-hidden />
                                                    {translateColor(color)}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                <div className="flex gap-3 w-full mb-5">
                                    <div className="flex items-center border border-gray-200 rounded-xl bg-white h-12 overflow-hidden shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => setQuantity(Math.max(1, (parseInt(quantity) || 1) - 1))}
                                            className="w-10 h-full flex items-center justify-center hover:bg-gray-50 text-gray-600"
                                        >
                                            <Minus className="w-4 h-4" />
                                        </button>
                                        <input
                                            type="number"
                                            min="1"
                                            value={quantity}
                                            onChange={(e) => {
                                                const val = parseInt(e.target.value);
                                                if (!isNaN(val)) setQuantity(val);
                                                else if (e.target.value === '') setQuantity('');
                                            }}
                                            onBlur={() => { if (quantity === '' || quantity < 1) setQuantity(1); }}
                                            className="w-14 text-center font-bold outline-none bg-transparent tabular-nums"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setQuantity(quantity === '' ? 1 : parseInt(quantity) + 1)}
                                            className="w-10 h-full flex items-center justify-center hover:bg-gray-50 text-gray-600"
                                        >
                                            <Plus className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            flyToCart(e.currentTarget);
                                            addToCart(selectedProduct, quantity === '' ? 1 : parseInt(quantity), selectedColor);
                                            showNotification(t('itemAdded') || 'Mahsulot savatga qo\'shildi!', 'success', t('addedToCartTitle'));
                                        }}
                                        className="flex-1 min-h-[48px] bg-primary hover:bg-primary-dark text-white rounded-xl font-bold transition-all shadow-lg hover:shadow-primary/30 flex items-center justify-center gap-2 px-4"
                                    >
                                        <ShoppingCart className="w-5 h-5 shrink-0" />
                                        <span className="truncate">{t('addToCart')}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => toggleFavorite(selectedProduct.id)}
                                        className={`w-12 h-12 shrink-0 flex items-center justify-center border rounded-xl transition-colors ${favorite ? 'border-red-200 bg-red-50 text-red-500' : 'border-gray-200 hover:border-primary hover:text-primary'}`}
                                        aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
                                    >
                                        <Heart className={`w-5 h-5 ${favorite ? 'fill-current' : ''}`} />
                                    </button>
                                </div>
                            </>
                        )}

                        <div className="flex items-center gap-2 text-sm text-gray-600 border-t border-gray-100 pt-4">
                            <ShieldCheck className="w-4 h-4 text-secondary shrink-0" />
                            <span>{t('warrantyDesc')}</span>
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="border-t border-gray-100 pt-6 md:pt-8">
                    <div className="flex gap-3 sm:gap-8 mb-6 sm:mb-8 border-b border-gray-100 overflow-x-auto scrollbar-hide -mx-1 px-1">
                        {['description', 'features', 'reviews'].map(tab => (
                            <button
                                key={tab}
                                type="button"
                                onClick={() => setActiveTab(tab)}
                                className={`pb-3 sm:pb-4 px-1 sm:px-2 font-bold text-sm sm:text-lg whitespace-nowrap shrink-0 transition-all relative ${activeTab === tab
                                    ? 'text-primary'
                                    : 'text-gray-400 hover:text-gray-600'
                                    }`}
                            >
                                {t(tab)}
                                <span className={`absolute bottom-0 left-0 w-full h-0.5 bg-primary transition-transform duration-300 ${activeTab === tab ? 'scale-x-100' : 'scale-x-0'}`}></span>
                            </button>
                        ))}
                    </div>

                    <div className="min-h-[200px]">
                        {activeTab === 'description' && (
                            <div className="prose max-w-none text-gray-600 leading-relaxed">
                                <p>{selectedProduct[`description_${language}`] || selectedProduct.description || ''}</p>
                            </div>
                        )}

                        {activeTab === 'features' && (
                            <div className="grid md:grid-cols-2 gap-4">
                                {selectedProduct.features && (() => {
                                    const f = selectedProduct.features;
                                    const byLang = f[language];
                                    const hasLangBuckets = f && typeof f === 'object' && ['uz', 'ru', 'en'].some((code) => Array.isArray(f[code]));

                                    if (Array.isArray(byLang)) {
                                        return byLang
                                            .filter((feature) => {
                                                if (typeof feature === 'string') return feature.trim() !== '';
                                                return String(feature?.name ?? '').trim() || String(feature?.value ?? '').trim();
                                            })
                                            .map((feature, idx) => {
                                                const line = typeof feature === 'string'
                                                    ? feature
                                                    : (() => {
                                                        const n = String(feature?.name ?? '').trim();
                                                        const v = String(feature?.value ?? '').trim();
                                                        if (n && v) return `${n}: ${v}`;
                                                        return n || v || '';
                                                    })();
                                                return (
                                                    <div key={idx} className="flex items-center p-4 bg-gray-50 rounded-lg">
                                                        <div className="w-2 h-2 bg-secondary rounded-full mr-3 shrink-0"></div>
                                                        <span className="text-gray-700 font-medium">{line}</span>
                                                    </div>
                                                );
                                            });
                                    }

                                    if (hasLangBuckets && !Array.isArray(byLang)) {
                                        return (
                                            <div className="col-span-full text-gray-500 italic md:col-span-2">
                                                {t('noFeatures') || 'No features available'}
                                            </div>
                                        );
                                    }

                                    return Object.entries(f).map(([key, value], idx) => (
                                        <div key={idx} className="flex items-center p-4 bg-gray-50 rounded-lg">
                                            <div className="w-2 h-2 bg-secondary rounded-full mr-3"></div>
                                            <span className="text-gray-700 font-medium">
                                                <span className="font-bold text-gray-900">{key}: </span>
                                                {value}
                                            </span>
                                        </div>
                                    ));
                                })()}
                                {!selectedProduct.features && (
                                    <div className="text-gray-500 italic">
                                        {t('noFeatures') || 'No features available'}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'reviews' && (
                            <div className="space-y-8">
                                {/* Reviews List */}
                                <div className="space-y-4">
                                    {reviews.length > 0 ? (
                                        reviews.map((review) => (
                                            <div key={review.id} className="bg-gray-50 p-6 rounded-xl">
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="font-bold text-gray-900">
                                                        {review.author_display_name?.trim() || 'Foydalanuvchi'}
                                                    </div>
                                                    <span className="text-sm text-gray-500">
                                                        {new Date(review.created_at).toLocaleDateString()}
                                                    </span>
                                                </div>
                                                <div className="flex text-yellow-400 mb-3">
                                                    {[...Array(5)].map((_, i) => (
                                                        <Star key={i} className={`w-4 h-4 ${i < review.rating ? 'fill-current' : 'text-gray-300'}`} />
                                                    ))}
                                                </div>
                                                <p className="text-gray-700">{review.comment}</p>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-center py-10 bg-gray-50 rounded-xl">
                                            <p className="text-gray-500 font-medium">{t('noReviews')}</p>
                                        </div>
                                    )}
                                </div>

                                {/* Review Form */}
                                <div className="border-t border-gray-100 pt-8">
                                    <h3 className="text-xl font-bold mb-6">{t('leaveReview')}</h3>
                                    <form onSubmit={handleSubmitReview} className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">{t('yourRating')}</label>
                                            <div className="flex gap-2">
                                                {[1, 2, 3, 4, 5].map((star) => (
                                                    <button
                                                        key={star}
                                                        type="button"
                                                        onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                                                        className={`text-2xl transition-colors ${reviewForm.rating >= star ? 'text-yellow-400' : 'text-gray-300'}`}
                                                    >
                                                        ★
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">{t('yourReview')}</label>
                                            <textarea
                                                rows="4"
                                                value={reviewForm.comment}
                                                onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                                                className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-primary focus:border-transparent"
                                                placeholder={t('reviewPlaceholder')}
                                                required
                                            ></textarea>
                                        </div>
                                        <button
                                            type="submit"
                                            disabled={submitStatus === 'submitting'}
                                            className="bg-primary text-white px-8 py-3 rounded-lg font-bold hover:bg-primary-dark transition shadow-lg hover:shadow-primary/30 disabled:opacity-70 disabled:cursor-not-allowed"
                                        >
                                            {submitStatus === 'submitting' ? t('submitting') : t('submit')}
                                        </button>

                                        {submitStatus === 'success' && (
                                            <div className="p-4 bg-green-50 text-green-700 rounded-lg border border-green-200 mt-4">
                                                {t('reviewSubmitted') || 'Sharhingiz qabul qilindi! Moderator tasdiqlagandan so\'ng chiqadi.'}
                                            </div>
                                        )}
                                        {submitStatus === 'error' && (
                                            <div className="p-4 bg-red-50 text-red-700 rounded-lg border border-red-200 mt-4">
                                                {t('errorMsg') || 'Xatolik yuz berdi. Iltimos qaytadan urinib ko\'ring.'}
                                            </div>
                                        )}
                                    </form>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
        </>
    );
};

export default ProductPage;