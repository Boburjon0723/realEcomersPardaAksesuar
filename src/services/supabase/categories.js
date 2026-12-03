import { supabase } from '../../supabaseClient';

const CATEGORIES_TABLE = 'categories';

// Get all categories
// Kategoriyalar kam o'zgaradi — Shop, Sidebar va Home bir vaqtda so'raganda bitta so'rov ketadi.
// 60 soniya keshlanadi; add/update/delete dan keyin kesh tozalanadi.
const CATEGORIES_TTL_MS = 60 * 1000;
let categoriesCache = null; // { at, promise }

export const invalidateCategoriesCache = () => {
    categoriesCache = null;
};

const fetchAllCategories = async () => {
    try {
        const { data, error } = await supabase
            .from(CATEGORIES_TABLE)
            .select('*')
            .order('name', { ascending: true });

        if (error) throw error;
        return { success: true, categories: data };
    } catch (error) {
        console.error('Error fetching categories:', error);
        return { success: false, error: error.message };
    }
};

export const getAllCategories = async () => {
    const now = Date.now();
    if (categoriesCache && now - categoriesCache.at < CATEGORIES_TTL_MS) return categoriesCache.promise;
    const promise = fetchAllCategories().then((res) => {
        // Xato natija keshlanmaydi — keyingi chaqiruv qayta urinadi
        if (!res.success && categoriesCache?.promise === promise) categoriesCache = null;
        return res;
    });
    categoriesCache = { at: now, promise };
    return promise;
};

// Add category
export const addCategory = async (categoryData) => {
    invalidateCategoriesCache();
    try {
        const { data, error } = await supabase
            .from(CATEGORIES_TABLE)
            .insert([categoryData])
            .select()
            .single();

        if (error) throw error;
        return { success: true, category: data };
    } catch (error) {
        return { success: false, error: error.message };
    }
};
