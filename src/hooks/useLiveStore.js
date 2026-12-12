// ==========================================
// Do'kon ma'lumotlari: brauzerda saqlanadi + CRM'dan realtime yangilanadi
// ==========================================
import { useLiveData, getLive } from '../services/liveCache';
import { getAllProducts, getProductById } from '../services/supabase/products';
import { getAllCategories, invalidateCategoriesCache } from '../services/supabase/categories';
import { getActiveBanners } from '../services/supabase/banners';
import { getSiteBenefits } from '../services/supabase/siteBenefits';
import { getAlbumImages } from '../services/supabase/albumImages';
import { getSettings } from '../services/supabase/settings';

// Fetcherlar xatoda undefined qaytaradi — keshdagi eski ma'lumot saqlanib qoladi.
export const fetchActiveProducts = async () => {
    const res = await getAllProducts(true);
    if (!res.success || res.isMock) return undefined;
    return res.products;
};
const fetchCategories = async () => {
    invalidateCategoriesCache();
    const res = await getAllCategories();
    return res.success ? res.categories || [] : undefined;
};
const fetchBanners = async () => {
    const res = await getActiveBanners();
    return res.success ? res.banners || [] : undefined;
};
const fetchBenefits = async () => {
    const res = await getSiteBenefits();
    return res.success ? res.benefits || [] : undefined;
};
const fetchAlbum = async () => {
    const res = await getAlbumImages();
    return res.success ? res.images || [] : undefined;
};
export const fetchSettings = async () => {
    const res = await getSettings();
    return res.success ? res.settings : undefined;
};

// Mahsulot nomidagi kategoriya ham `categories` jadvalidan join qilinadi
const PRODUCT_TABLES = ['products', 'categories'];

export const useActiveProducts = () => useLiveData('products:active', fetchActiveProducts, PRODUCT_TABLES);
export const useCategories = () => useLiveData('categories', fetchCategories, ['categories']);
export const useBanners = () => useLiveData('banners:active', fetchBanners, ['banners']);
export const useSiteBenefits = () => useLiveData('site_benefits', fetchBenefits, ['site_benefits']);
export const useAlbumImages = () => useLiveData('album_images', fetchAlbum, ['album_images']);
export const useSettingsLive = () => useLiveData('settings', fetchSettings, ['settings']);

export const getSettingsLive = () => getLive('settings', fetchSettings, ['settings']);

const fetchProduct = (id) => async () => {
    const res = await getProductById(id);
    if (res.success && res.product) return res.product;
    // Topilmadi (o'chirilgan) — null keshlanadi, tarmoq xatosi — undefined
    return res.notFound ? null : undefined;
};

/** Bitta mahsulot: id bo'sh bo'lsa kesh ishlatilmaydi */
export const useProductLive = (id) =>
    useLiveData(`product:${id || ''}`, fetchProduct(id), PRODUCT_TABLES);
