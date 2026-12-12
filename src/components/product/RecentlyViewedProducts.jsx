import React, { useMemo } from 'react';
import { useApp } from '../../hooks/useApp';
import { useLanguage } from '../../contexts/LanguageContext';
import { useActiveProducts } from '../../hooks/useLiveStore';
import ProductGrid from './ProductGrid';

const RecentlyViewedProducts = () => {
    const { recentlyViewed } = useApp();
    const { t } = useLanguage();
    const productsLive = useActiveProducts();
    const loading = productsLive.loading;
    const products = useMemo(() => {
        const all = productsLive.data || [];
        return (recentlyViewed || []).map((id) => all.find((p) => p.id === id)).filter(Boolean);
    }, [productsLive.data, recentlyViewed]);

    if (!recentlyViewed || recentlyViewed.length === 0 || products.length === 0) return null;

    return (
        <section className="mb-16">
            <h2 className="text-2xl font-display font-bold text-gray-900 mb-6">
                {t('recentlyViewed')}
            </h2>
            {loading ? (
                <ProductGrid products={[]} loading={true} />
            ) : (
                <ProductGrid products={products} />
            )}
        </section>
    );
};

export default RecentlyViewedProducts;
