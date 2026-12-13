import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../hooks/useApp';
import { useLanguage } from '../contexts/LanguageContext';
import PageMeta from '../components/common/PageMeta';
import ProductGrid from '../components/product/ProductGrid';
import Sidebar from '../components/layout/Sidebar'; // Reusing existing Sidebar logic but wrapping it
import { useActiveProducts, useCategories } from '../hooks/useLiveStore';
import { sortProductsForDisplay } from '../utils/productSort';
import Breadcrumb from '../components/common/Breadcrumb';
import { X, Search } from 'lucide-react';

const ShopPage = () => {
    const { searchQuery, setSearchQuery, selectedCategory, setSelectedCategory, setCurrentPage, settings } = useApp();
    const { language, t } = useLanguage();
    // Brauzerda saqlangan + CRM'dan realtime yangilanadigan ma'lumot
    const productsLive = useActiveProducts();
    const categoriesLive = useCategories();
    const products = useMemo(() => productsLive.data || [], [productsLive.data]);
    const categories = useMemo(() => categoriesLive.data || [], [categoriesLive.data]);
    const loading = productsLive.loading;
    const gridTopRef = useRef(null);
    const chipsRef = useRef(null);
    const [headerH, setHeaderH] = useState(56);
    const [sortBy, setSortBy] = useState('newest'); // newest | price_asc | price_desc

    // Telefonda kategoriya chiplari sarlavha ostida yopishib turishi uchun sarlavha balandligi
    useEffect(() => {
        const header = document.querySelector('header');
        if (!header) return undefined;
        const update = () => setHeaderH(header.offsetHeight || 56);
        update();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
        ro?.observe(header);
        return () => ro?.disconnect();
    }, []);

    // Kategoriya almashganda: ro'yxat boshiga silliq qaytish + tanlangan chipni ko'rinadigan joyga surish
    const selectedKey = selectedCategory?.category || '__all__';
    // Faqat kategoriya haqiqatan almashganda (sarlavha balandligi o'lchanganda emas —
    // aks holda mahsulotdan «orqaga» qaytilganda tiklangan o'rin buziladi)
    const prevSelectedKeyRef = useRef(selectedKey);
    const headerHRef = useRef(headerH);
    headerHRef.current = headerH;
    useEffect(() => {
        if (prevSelectedKeyRef.current === selectedKey) return;
        prevSelectedKeyRef.current = selectedKey;
        const top = gridTopRef.current;
        if (top) {
            const y = top.getBoundingClientRect().top + window.scrollY - headerHRef.current - 64;
            if (window.scrollY > y) window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
    }, [selectedKey]);
    useEffect(() => {
        const box = chipsRef.current;
        const chip = box?.querySelector('[data-active="true"]');
        if (box && chip) {
            const left = chip.offsetLeft - box.clientWidth / 2 + chip.clientWidth / 2;
            box.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
        }
    }, [selectedKey, categories.length]);

    // Filter products
    const searchTerms = searchQuery.toLowerCase().split(' ').filter(word => word.length > 0);
    const matchesSearchFor = (product) => {

        const localizedName = product[`name_${language}`]?.toLowerCase() || product.name?.toLowerCase() || '';
        const code = product.size?.toLowerCase() || '';
        const colors = product.colors || [];
        const categoryName = product.categories?.name?.toLowerCase() || '';

        return searchTerms.length === 0 || searchTerms.every(term => {
            const inName = localizedName.includes(term);
            const inCode = code.includes(term);
            const inColors = colors.some(c => c.toLowerCase().includes(term));
            const inCategory = categoryName.includes(term);

            return inName || inCode || inColors || inCategory;
        });
    };
    const searchMatched = products.filter(matchesSearchFor);
    const filteredProducts = searchMatched.filter(product =>
        !selectedCategory || product.categories?.name === selectedCategory.category
    );

    // Har bir kategoriyadagi mahsulotlar soni (qidiruvni hisobga olgan holda)
    const categoryCounts = useMemo(() => {
        const m = {};
        for (const p of searchMatched) {
            const k = p.categories?.name;
            if (k) m[k] = (m[k] || 0) + 1;
        }
        return m;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [products, searchQuery, language]);

    const pickCategory = (name) => {
        if (!name || selectedCategory?.category === name) setSelectedCategory(null);
        else setSelectedCategory({ category: name, subcategory: null });
    };

    const sortedProducts = React.useMemo(() => {
        if (filteredProducts.length === 0) return [];

        const categoryKeyOf = (p) => p.categories?.name || p.category_id || 'uncategorized';

        // Bitta kategoriya: tartib ichkarida (sort_order → kod → nom → sana/narx)
        if (selectedCategory) {
            return sortProductsForDisplay(filteredProducts, sortBy, language);
        }

        // Barcha mahsulotlar: avval har bir kategoriya ichida tartib, keyin navbatma-navbat aralashtirish
        const byCategory = {};
        filteredProducts.forEach((p) => {
            const key = categoryKeyOf(p);
            if (!byCategory[key]) byCategory[key] = [];
            byCategory[key].push(p);
        });

        const categoryKeys = Object.keys(byCategory).sort((a, b) =>
            String(a).localeCompare(String(b), undefined, { sensitivity: 'base' })
        );

        const sortedByCategory = {};
        let total = 0;
        for (const key of categoryKeys) {
            sortedByCategory[key] = sortProductsForDisplay(byCategory[key], sortBy, language);
            total += sortedByCategory[key].length;
        }

        const interleaved = [];
        let idx = 0;
        while (interleaved.length < total) {
            for (const key of categoryKeys) {
                const row = sortedByCategory[key];
                if (row[idx] != null) interleaved.push(row[idx]);
            }
            idx++;
        }
        return interleaved;
    }, [filteredProducts, sortBy, selectedCategory, language]);

    const categoryDisplayName = selectedCategory
        ? (categories.find(c => c.name === selectedCategory.category)?.[`name_${language}`] || selectedCategory.category)
        : null;

    const breadcrumbItems = [
        { label: t('home'), onClick: () => setCurrentPage('home') },
        ...(selectedCategory
            ? [
                { label: t('shop'), onClick: () => { setSelectedCategory(null); setCurrentPage('shop'); } },
                { label: categoryDisplayName }
            ]
            : [{ label: t('shop') }])
    ];

    return (
        <>
            <PageMeta title={t('shop')} description={t('metaDescShop')} siteName={settings?.site_name} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12 py-6 sm:py-8">
            <Breadcrumb items={breadcrumbItems} />
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-center mb-8">
                <h1 key={selectedKey} className="cat-title-swap text-3xl font-display font-bold text-gray-900 mb-4 md:mb-0">
                    {selectedCategory ? (
                        categories.find(c => c.name === selectedCategory.category)?.[`name_${language}`] || selectedCategory.category
                    ) : (t('shopAll') || 'Shop All Products')}
                </h1>

                <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto">
                    {/* Search Bar */}
                    <div className="relative w-full sm:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder={t('search') || "Search..."}
                            aria-label={t('search') || 'Search'}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm text-sm"
                        />
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-2 sm:gap-4 w-full sm:w-auto justify-between sm:justify-end pl-0 sm:pl-0">
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            aria-label={t('sortBy') || 'Sort'}
                            className="min-w-0 flex-1 sm:flex-none px-3 sm:px-4 py-2 border border-gray-200 rounded-xl bg-white text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        >
                            <option value="newest">{t('sortNewest') || 'Yangilar'}</option>
                            <option value="price_asc">{t('sortPriceAsc') || 'Narx: pastdan yuqoriga'}</option>
                            <option value="price_desc">{t('sortPriceDesc') || 'Narx: yuqoridan pastga'}</option>
                        </select>
                        {/* Telefonda alohida qatorda — tanlov ro'yxati siqilmasin */}
                        <span className="order-last w-full sm:order-none sm:w-auto text-gray-500 text-xs sm:text-sm whitespace-nowrap shrink-0">{filteredProducts.length} {t('items')}</span>
                    </div>
                </div>
            </div>

            {/* Telefon: kategoriyalar — yonga suriladigan chiplar (filtr oynasi o'rniga, darhol ko'rinadi) */}
            {categories.length > 0 && (
                <div
                    className="md:hidden sticky z-30 -mx-4 sm:-mx-6 mb-4 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80 border-b border-gray-100"
                    style={{ top: headerH }}
                >
                    <div
                        ref={chipsRef}
                        role="tablist"
                        aria-label={t('categories') || 'Categories'}
                        className="flex gap-2 overflow-x-auto px-4 sm:px-6 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                        {[{ id: '__all__', name: null }, ...categories].map((c) => {
                            const active = c.name ? selectedCategory?.category === c.name : !selectedCategory;
                            const label = c.name ? (c[`name_${language}`] || c.name) : (t('allShort') || t('allCategories') || 'All');
                            const count = c.name ? categoryCounts[c.name] || 0 : searchMatched.length;
                            if (c.name && count === 0 && !active) return null;
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    data-active={active ? 'true' : 'false'}
                                    onClick={() => pickCategory(c.name)}
                                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors duration-200 ${
                                        active
                                            ? 'bg-primary text-white shadow-md shadow-primary/20'
                                            : 'bg-gray-100 text-gray-700 active:bg-gray-200'
                                    }`}
                                >
                                    <span className="whitespace-nowrap">{label}</span>
                                    <span className={`text-[11px] font-bold tabular-nums rounded-full px-1.5 ${active ? 'bg-white/20' : 'bg-white text-gray-500'}`}>
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className="flex gap-8">
                {/* Sidebar (Desktop) */}
                <div className="hidden md:block w-64 flex-shrink-0">
                    <Sidebar counts={categoryCounts} totalCount={searchMatched.length} />
                </div>

                {/* Product Grid */}
                <div ref={gridTopRef} className="flex-1 min-w-0 rounded-2xl bg-gray-50/80 p-2 sm:p-4 md:p-6 scroll-mt-32">
                    {selectedCategory && (
                        <div key={`filter:${selectedKey}`} className="cat-title-swap mb-6 flex items-center">
                            <span className="text-gray-600 mr-2">{t('activeFilter') || 'Active Filter'}:</span>
                            <span className="inline-flex items-center px-3 py-1 bg-primary/10 text-primary rounded-full text-sm font-medium">
                                {categories.find(c => c.name === selectedCategory.category)?.[`name_${language}`] || selectedCategory.category}
                                <button
                                    onClick={() => setSelectedCategory(null)}
                                    className="ml-2 hover:bg-primary/20 rounded-full p-0.5"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            </span>
                        </div>
                    )}

                    {loading ? (
                        <ProductGrid products={[]} loading={true} withSidebar />
                    ) : filteredProducts.length > 0 ? (
                        // key — kategoriya almashganda ro'yxat silliq paydo bo'ladi (birdaniga almashmaydi)
                        <div key={`grid:${selectedKey}`} className="grid-swap-enter">
                            <ProductGrid products={sortedProducts} withSidebar />
                        </div>
                    ) : (
                        <div className="text-center py-20 bg-gray-50 rounded-xl">
                            <p className="text-gray-500 text-lg">No products found matching your criteria.</p>
                            <button
                                onClick={() => setSelectedCategory(null)}
                                className="mt-4 text-primary font-medium hover:underline"
                            >
                                Clear filters
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
        </>
    );
};

export default ShopPage;
