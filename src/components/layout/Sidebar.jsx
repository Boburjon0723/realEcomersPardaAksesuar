import React, { useState, useEffect } from 'react';
import { ChevronRight } from 'lucide-react';
import { useApp } from '../../hooks/useApp';
import { useLanguage } from '../../contexts/LanguageContext';
import { getAllCategories } from '../../services/supabase/categories';

const Sidebar = ({ counts = null, totalCount = null }) => {
    const { selectedCategory, setSelectedCategory } = useApp();
    const { t, language } = useLanguage();
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchCategories = async () => {
            const result = await getAllCategories();
            if (result.success) {
                setCategories(result.categories || []);
            }
            setLoading(false);
        };
        fetchCategories();
    }, []);

    // Helper to handle selection. Since DB doesn't have subcategories, we just set category.
    const handleCategoryClick = (categoryName) => {
        if (selectedCategory?.category === categoryName && !selectedCategory?.subcategory) {
            setSelectedCategory(null); // Deselect
        } else {
            setSelectedCategory({ category: categoryName, subcategory: null });
        }
    };

    if (loading) {
        return <div className="p-6 bg-gray-50 rounded-xl border border-gray-100 animate-pulse h-64"></div>;
    }

    return (
        <aside className="bg-gray-50 rounded-xl p-6 border border-gray-100 md:sticky md:top-24 md:max-h-[calc(100vh-7rem)] md:overflow-y-auto">
            <h3 className="font-display font-bold text-lg mb-6 pb-2 border-b border-gray-200">
                {t('categories') || 'Categories'}
            </h3>
            <div className="space-y-2">
                <button
                    onClick={() => setSelectedCategory(null)}
                    className={`block w-full text-left px-4 py-2 rounded-lg text-sm transition-colors ${!selectedCategory
                        ? 'bg-primary text-white font-bold'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-primary'
                        }`}
                >
                    <span className="flex items-center justify-between gap-2">
                        <span>{t('allCategories') || 'All Categories'}</span>
                        {totalCount != null && (
                            <span className={`text-xs tabular-nums ${!selectedCategory ? 'text-white/80' : 'text-gray-400'}`}>{totalCount}</span>
                        )}
                    </span>
                </button>

                {categories.map((category) => {
                    const displayName = category[`name_${language}`] || category.name;
                    return (
                        <button
                            key={category.id}
                            onClick={() => handleCategoryClick(category.name)}
                            className={`block w-full text-left px-4 py-2 rounded-lg text-sm transition-all duration-200 flex items-center justify-between gap-2 ${selectedCategory?.category === category.name
                                ? 'bg-white border-l-4 border-primary text-primary font-bold shadow-sm'
                                : 'text-gray-600 hover:bg-gray-100 hover:text-primary'
                                }`}
                        >
                            <span>{displayName}</span>
                            <span className="flex items-center gap-1 shrink-0">
                                {counts && (
                                    <span className="text-xs tabular-nums text-gray-400">{counts[category.name] || 0}</span>
                                )}
                                {selectedCategory?.category === category.name && <ChevronRight className="w-4 h-4" />}
                            </span>
                        </button>
                    );
                })}
            </div>

        </aside>
    );
};

export default Sidebar;