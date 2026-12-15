// ==========================================
// src/App.jsx - ASOSIY FAYL (React Router + URL)
// ==========================================
import React, { Suspense, lazy, useEffect, useLayoutEffect, useRef } from 'react';
import { Routes, Route, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { AppProvider } from './contexts/AppContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider } from './contexts/AuthContext';
import { useApp } from './hooks/useApp';

// Layout
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import FloatingContacts from './components/layout/FloatingContacts';
import Snowfall from './components/common/Snowfall';

// Pages — bosh sahifa darhol, qolganlari ochilganda yuklanadi (asosiy JS paketi kichrayadi)
import HomePage from './pages/HomePage';

// Components
import ChangePasswordModal from './components/auth/ChangePasswordModal';
import ErrorBoundary from './components/common/ErrorBoundary';
import RouteProgress, { useRoutePending } from './components/common/RouteProgress';
import { initMotion } from './utils/motion';
import { saveScroll, getSavedScroll, restoreScroll, trackPath, highlightLastProduct, setLastViewedProduct } from './utils/scrollMemory';
import { useLanguage } from './contexts/LanguageContext';

/**
 * Yangi deploydan keyin eski chunk topilmasa (ChunkLoadError) — sahifani bir marta yangilaymiz.
 */
function lazyWithRetry(factory) {
  const key = 'chunk_reload_once';
  return lazy(() =>
    factory()
      .then((mod) => {
        // Muvaffaqiyatli yuklandi — keyingi deploy uchun qayta urinish ruxsati
        try { sessionStorage.removeItem(key); } catch { /* ignore */ }
        return mod;
      })
      .catch((err) => {
      const isChunkErr = /Loading chunk|ChunkLoadError|Failed to fetch dynamically imported module/i.test(
        String(err?.message || err)
      );
      if (isChunkErr && typeof window !== 'undefined' && !sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
        return new Promise(() => {});
      }
      throw err;
    })
  );
}

// Sahifa kodlarini brauzer bo'sh paytida oldindan yuklab qo'yamiz — o'tish darhol bo'ladi
const pageImports = [];
function page(factory) {
  pageImports.push(factory);
  return lazyWithRetry(factory);
}

const ShopPage = page(() => import('./pages/ShopPage'));
const ProductPage = page(() => import('./pages/ProductPage'));
const CartPage = page(() => import('./pages/CartPage'));
const CheckoutPage = page(() => import('./pages/CheckoutPage'));
const AboutPage = page(() => import('./pages/AboutPage'));
const ServicesPage = page(() => import('./pages/ServicesPage'));
const ContactPage = page(() => import('./pages/ContactPage'));
const MyOrdersPage = page(() => import('./pages/MyOrdersPage'));
const ProfilePage = page(() => import('./pages/ProfilePage'));
const AlbumPage = page(() => import('./pages/AlbumPage'));
const ShippingPage = page(() => import('./pages/ShippingPage'));
const ReturnsPage = page(() => import('./pages/ReturnsPage'));
const FaqPage = page(() => import('./pages/FaqPage'));
const TermsPage = page(() => import('./pages/TermsPage'));
const PrivacyPage = page(() => import('./pages/PrivacyPage'));
const NotFoundPage = page(() => import('./pages/NotFoundPage'));

function prefetchPages() {
  const run = () => {
    // Sekin internet yoki trafik tejash rejimida oldindan yuklamaymiz
    const conn = navigator.connection;
    if (conn && (conn.saveData || /2g/.test(conn.effectiveType || ''))) return;
    pageImports.reduce(
      (chain, load) => chain.then(() => load().catch(() => {})),
      Promise.resolve()
    );
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 2500);
}

/** Sahifa kodi yuklanayotganda: aylanuvchi belgi o'rniga sahifa skeleti */
function PageFallback() {
  useRoutePending();
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 lg:px-12 pt-8 pb-16" role="status" aria-live="polite" aria-busy="true">
      <div className="page-skeleton-block h-8 w-48 mb-4" />
      <div className="page-skeleton-block h-4 w-72 max-w-full mb-8" />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="page-skeleton-block aspect-[4/5]" />
        ))}
      </div>
    </div>
  );
}

function ErrorBoundaryWrapper({ children }) {
  const { t } = useLanguage();
  return <ErrorBoundary t={t}>{children}</ErrorBoundary>;
}

function MainLayout() {
  const location = useLocation();
  const { showPasswordRecovery, setShowPasswordRecovery } = useApp();

  const navigationType = useNavigationType();
  const lastY = useRef(0);
  const prevKey = useRef(null);
  const prevPath = useRef(null);

  // Brauzer o'zi tiklamaydi — o'zimiz boshqaramiz
  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        lastY.current = window.scrollY;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    // Sahifa yangilanganda/yopilganda ham joriy o'rin saqlansin
    const onHide = () => saveScroll(prevKey.current, window.scrollY);
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onHide);
    };
  }, []);

  // Har bir tarix yozuvi (location.key) uchun o'rin eslab qolinadi:
  // yangi sahifaga o'tilganda — tepadan ochiladi, «orqaga/oldinga» bosilganda — avvalgi joyiga qaytadi.
  // useLayoutEffect: yangi sahifa chizilishidan oldin, eski o'rin hali buzilmagan payt.
  useLayoutEffect(() => {
    // Tabdagi birinchi yozuvning kaliti doim 'default' — manzil bilan ajratamiz
    const key = location.key === 'default' ? `default:${location.pathname}` : location.key;
    if (prevKey.current && prevKey.current !== key) saveScroll(prevKey.current, lastY.current);
    const samePage = prevPath.current === location.pathname;
    prevKey.current = key;
    prevPath.current = location.pathname;
    trackPath(location.pathname);

    // Mahsulotdan orqaga qaytilganda — o'sha kartochka oltin halqa bilan ko'rsatiladi
    if (navigationType === 'POP') highlightLastProduct();
    else setLastViewedProduct(null);

    const saved = navigationType === 'POP' ? getSavedScroll(key) : null;
    if (saved != null && saved > 0) {
      lastY.current = saved;
      return restoreScroll(saved);
    }
    // Faqat ?query o'zgarsa (o'sha sahifa) — joyida qoladi
    if (samePage) return undefined;
    lastY.current = 0;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    return undefined;
  }, [location.key, location.pathname, navigationType]);

  useEffect(() => {
    initMotion();
    prefetchPages();
  }, []);

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans text-gray-900 overflow-x-clip">
      <RouteProgress />
      <Header />
      <main className="flex-1">
        <Suspense fallback={<PageFallback />}>
          {/* key — har yangi sahifada o'tish animatsiyasi qayta ishlaydi */}
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </Suspense>
      </main>
      <FloatingContacts />
      {/* To'lov sahifasida chalg'itmaslik uchun qor yog'maydi */}
      {location.pathname !== '/checkout' && <Snowfall />}
      <Footer />
      {showPasswordRecovery && (
        <ChangePasswordModal
          variant="recovery"
          onClose={() => setShowPasswordRecovery(false)}
          onSuccess={() => setShowPasswordRecovery(false)}
        />
      )}
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="shop" element={<ShopPage />} />
        <Route path="product/:productId" element={<ProductPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="orders" element={<MyOrdersPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="album" element={<AlbumPage />} />
        <Route path="shipping" element={<ShippingPage />} />
        <Route path="returns" element={<ReturnsPage />} />
        <Route path="faq" element={<FaqPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AppProvider>
          <ErrorBoundaryWrapper>
            <AppRoutes />
          </ErrorBoundaryWrapper>
        </AppProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
