import React, { createContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useSettingsLive, useCategories } from '../hooks/useLiveStore';
import { supabase, isPasswordRecoveryPending, markPasswordRecoveryPending } from '../supabaseClient';
import { mapAuthUserToAppUser } from '../utils/mapAuthUser';
import { isWholesaleSite } from '../utils/siteMode';
import { getPriceTiers, tierUnitPrice, categoryTierUnitPrice } from '../utils/price';

export const AppContext = createContext();

const itemCategoryId = (item) => {
    const id = item?.category_id ?? item?.categoryId;
    return id != null && id !== '' ? String(id) : null;
};

export const AppProvider = ({ children }) => {
    const [currentUser, setCurrentUser] = useState(null);
    const [cart, setCart] = useState([]);
    const [favorites, setFavorites] = useState([]);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [showAuth, setShowAuth] = useState(false);
    const [isLogin, setIsLogin] = useState(true);
    const [showPasswordRecovery, setShowPasswordRecovery] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [recentlyViewed, setRecentlyViewed] = useState([]);
    const [settings, setSettings] = useState({
        site_name: 'Nuur Home',
        logo_url: '/favicon.svg',
        phone: '',
        address: '',
        work_hours: '',
        telegram_url: '',
        instagram_url: '',
        facebook_url: '',
        latitude: null,
        longitude: null
    });

    // LocalStorage dan yuklash va Settings yuklash
    useEffect(() => {
        const savedCart = localStorage.getItem('cart');
        const savedFavorites = localStorage.getItem('favorites');

        if (savedCart) setCart(JSON.parse(savedCart));
        if (savedFavorites) setFavorites(JSON.parse(savedFavorites));

        // Get initial Supabase session
        const getInitialSession = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                const user = mapAuthUserToAppUser(session.user);
                setCurrentUser(user);
                localStorage.setItem('user', JSON.stringify(user));
                // Zaxira: ba’zi brauzer/holatlarda PASSWORD_RECOVERY hodisasi kechiksa ham hash da type=recovery bo‘ladi
                if (typeof window !== 'undefined') {
                    try {
                        const hashParams = new URLSearchParams(
                            (window.location.hash || '').replace(/^#/, '')
                        );
                        if (hashParams.get('type') === 'recovery') {
                            setShowPasswordRecovery(true);
                        }
                    } catch {
                        /* ignore */
                    }
                }
            } else {
                // If no session but we have something in localStorage, keep it for UI 
                // but real auth actions might still fail. 
                // Better to clear if no real session exists.
                // const savedUser = localStorage.getItem('user');
                // if (savedUser) setCurrentUser(JSON.parse(savedUser));
            }
        };

        getInitialSession();

        // Listen for Supabase auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'PASSWORD_RECOVERY' && session?.user) {
                markPasswordRecoveryPending();
                setShowPasswordRecovery(true);
            }
            if (event === 'SIGNED_IN' && session?.user && isPasswordRecoveryPending()) {
                setShowPasswordRecovery(true);
            }
            if (session?.user) {
                const user = mapAuthUserToAppUser(session.user);
                setCurrentUser(user);
                localStorage.setItem('user', JSON.stringify(user));
            } else if (event === 'SIGNED_OUT') {
                setCurrentUser(null);
                localStorage.removeItem('user');
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    // Sayt sozlamalari: saqlangan nusxa darhol, CRM'da o'zgarsa realtime yangilanadi
    const settingsLive = useSettingsLive();
    useEffect(() => {
        if (settingsLive.data) setSettings(settingsLive.data);
    }, [settingsLive.data]);

    // LocalStorage ga saqlash
    useEffect(() => {
        localStorage.setItem('cart', JSON.stringify(cart));
    }, [cart]);

    const cartProductIds = useMemo(
        () => [...new Set(cart.map((item) => item.id).filter((id) => id != null && id !== ''))].join(','),
        [cart]
    );

    useEffect(() => {
        if (!cartProductIds) return undefined;
        let cancelled = false;
        (async () => {
            const ids = cartProductIds.split(',');
            const { data, error } = await supabase
                .from('products')
                .select('id, netto_kg, brutto_kg, master_pack_qty, master_box_kg')
                .in('id', ids);
            if (cancelled || error || !data) return;
            const byId = new Map(data.map((row) => [String(row.id), row]));
            setCart((prev) => {
                let changed = false;
                const next = prev.map((item) => {
                    const fresh = byId.get(String(item.id));
                    if (!fresh) return item;
                    const patch = {
                        netto_kg: fresh.netto_kg,
                        brutto_kg: fresh.brutto_kg,
                        master_pack_qty: fresh.master_pack_qty,
                        master_box_kg: fresh.master_box_kg,
                    };
                    const same = Object.keys(patch).every((key) => item[key] === patch[key]);
                    if (same) return item;
                    changed = true;
                    return { ...item, ...patch };
                });
                return changed ? next : prev;
            });
        })();
        return () => {
            cancelled = true;
        };
    }, [cartProductIds]);

    useEffect(() => {
        localStorage.setItem('favorites', JSON.stringify(favorites));
    }, [favorites]);

    useEffect(() => {
        localStorage.setItem('recentlyViewed', JSON.stringify(recentlyViewed));
    }, [recentlyViewed]);

    // Recently viewed - ProductPage da mahsulot ko'rilganda qo'shiladi
    // useCallback: useEffect dependency bo'lsa har renderda yangi ref bo'lmasin (cheksiz loop oldini olish)
    const addToRecentlyViewed = useCallback((productId) => {
        if (!productId) return;
        setRecentlyViewed(prev => {
            if (prev[0] === productId) return prev;
            const filtered = prev.filter(id => id !== productId);
            return [productId, ...filtered].slice(0, 10);
        });
    }, []);

    const addToCart = useCallback((product, quantity = 1, selectedColor = null) => {
        setCart(prev => {
            const colorToUse = selectedColor || product.color || (product.colors && product.colors[0]);
            const cartItemId = `${product.id}-${colorToUse || 'default'}`;

            const existing = prev.find(item => item.cartItemId === cartItemId);
            if (existing) {
                return prev.map(item =>
                    item.cartItemId === cartItemId
                        ? { ...item, quantity: item.quantity + quantity }
                        : item
                );
            }
            return [...prev, { ...product, quantity, selectedColor: colorToUse, cartItemId }];
        });
    }, []);

    const removeFromCart = useCallback((cartItemId) => {
        setCart(prev => prev.filter(item => item.cartItemId !== cartItemId));
    }, []);

    const updateQuantity = useCallback((cartItemId, quantity) => {
        setCart((prev) => {
            const item = prev.find((i) => i.cartItemId === cartItemId);
            const min = item?.is_kg ? 0.001 : 1;
            const q = Number(quantity);
            if (!Number.isFinite(q) || q < min) return prev;
            return prev.map((it) =>
                it.cartItemId === cartItemId ? { ...it, quantity: q } : it
            );
        });
    }, []);

    const clearCart = useCallback(() => {
        setCart([]);
    }, []);

    const calculatePrice = useCallback((product, quantity) => {
        if (product && getPriceTiers(product).length) return tierUnitPrice(product, quantity);
        if (!product || !product.priceRanges || !isWholesaleSite()) return product?.price || 0;
        const range = product.priceRanges.find(r => quantity >= r.min && quantity <= r.max);
        const discount = range ? range.discount : 0;
        return product.price * (1 - discount / 100);
    }, []);

    /** Bir mahsulotning savatdagi jami miqdori (barcha ranglar) — optom bosqichi shunga qarab */
    const productQtyInCart = useCallback(
        (productId) =>
            cart.reduce((s, it) => (String(it.id) === String(productId) ? s + (Number(it.quantity) || 0) : s), 0),
        [cart]
    );

    // Kategoriya optom chegaralari (CRM'da o'zgarsa realtime yangilanadi)
    const categoriesLive = useCategories();
    const categoriesById = useMemo(() => {
        const map = new Map();
        for (const c of categoriesLive.data || []) if (c?.id != null) map.set(String(c.id), c);
        return map;
    }, [categoriesLive.data]);

    /** Savatdagi har bir kategoriyaning jami miqdori (kg ham qo'shiladi) */
    const categoryQtyInCart = useMemo(() => {
        const map = new Map();
        for (const it of cart) {
            const cid = itemCategoryId(it);
            if (!cid) continue;
            map.set(cid, (map.get(cid) || 0) + (Number(it.quantity) || 0));
        }
        return map;
    }, [cart]);

    /**
     * Savatdagi qatorning 1 dona narxi: mahsulot bosqichi (shu mahsulot jami miqdori bo'yicha)
     * va kategoriya sharti (kategoriya jami miqdori bo'yicha) — arzonrog'i.
     */
    const cartUnitPrice = useCallback(
        (item) => {
            const own = calculatePrice(item, Math.max(Number(item?.quantity) || 0, productQtyInCart(item?.id)));
            const cid = itemCategoryId(item);
            const category = cid ? categoriesById.get(cid) : null;
            if (!category) return own;
            const byCategory = categoryTierUnitPrice(item, category, categoryQtyInCart.get(cid) || 0);
            return Math.min(own, byCategory);
        },
        [calculatePrice, productQtyInCart, categoriesById, categoryQtyInCart]
    );

    const getTotalPrice = useCallback(() => {
        return cart.reduce((total, item) => {
            return total + cartUnitPrice(item) * item.quantity;
        }, 0);
    }, [cart, cartUnitPrice]);

    const getCartCount = useCallback(() => {
        return cart.reduce((total, item) => total + item.quantity, 0);
    }, [cart]);

    const toggleFavorite = useCallback((productId) => {
        setFavorites(prev =>
            prev.includes(productId)
                ? prev.filter(id => id !== productId)
                : [...prev, productId]
        );
    }, []);

    const isFavorite = useCallback((productId) => {
        return favorites.includes(productId);
    }, [favorites]);

    const value = useMemo(
        () => ({
            currentUser,
            setCurrentUser,
            cart,
            addToCart,
            removeFromCart,
            updateQuantity,
            clearCart,
            calculatePrice,
            cartUnitPrice,
            getTotalPrice,
            getCartCount,
            favorites,
            toggleFavorite,
            isFavorite,
            selectedProduct,
            setSelectedProduct,
            showAuth,
            setShowAuth,
            isLogin,
            setIsLogin,
            showPasswordRecovery,
            setShowPasswordRecovery,
            searchQuery,
            setSearchQuery,
            selectedCategory,
            setSelectedCategory,
            recentlyViewed,
            addToRecentlyViewed,
            settings,
            setSettings
        }),
        [
            currentUser,
            cart,
            favorites,
            selectedProduct,
            showAuth,
            isLogin,
            showPasswordRecovery,
            searchQuery,
            selectedCategory,
            recentlyViewed,
            settings,
            addToCart,
            removeFromCart,
            updateQuantity,
            clearCart,
            calculatePrice,
            cartUnitPrice,
            getTotalPrice,
            getCartCount,
            toggleFavorite,
            isFavorite,
            addToRecentlyViewed
        ]
    );

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

