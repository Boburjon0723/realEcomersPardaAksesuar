// ==========================================
// src/App.jsx - ASOSIY FAYL (React Router + URL)
// ==========================================
import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Outlet, useLocation } from 'react-router-dom';
import { AppProvider } from './contexts/AppContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider } from './contexts/AuthContext';
import { useApp } from './hooks/useApp';

// Layout
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import FloatingContacts from './components/layout/FloatingContacts';

// Pages — bosh sahifa darhol, qolganlari ochilganda yuklanadi (asosiy JS paketi kichrayadi)
import HomePage from './pages/HomePage';

// Components
import ChangePasswordModal from './components/auth/ChangePasswordModal';
import ErrorBoundary from './components/common/ErrorBoundary';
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

const ShopPage = lazyWithRetry(() => import('./pages/ShopPage'));
const ProductPage = lazyWithRetry(() => import('./pages/ProductPage'));
const CartPage = lazyWithRetry(() => import('./pages/CartPage'));
const CheckoutPage = lazyWithRetry(() => import('./pages/CheckoutPage'));
const AboutPage = lazyWithRetry(() => import('./pages/AboutPage'));
const ServicesPage = lazyWithRetry(() => import('./pages/ServicesPage'));
const ContactPage = lazyWithRetry(() => import('./pages/ContactPage'));
const MyOrdersPage = lazyWithRetry(() => import('./pages/MyOrdersPage'));
const ProfilePage = lazyWithRetry(() => import('./pages/ProfilePage'));
const AlbumPage = lazyWithRetry(() => import('./pages/AlbumPage'));
const ShippingPage = lazyWithRetry(() => import('./pages/ShippingPage'));
const ReturnsPage = lazyWithRetry(() => import('./pages/ReturnsPage'));
const FaqPage = lazyWithRetry(() => import('./pages/FaqPage'));
const TermsPage = lazyWithRetry(() => import('./pages/TermsPage'));
const PrivacyPage = lazyWithRetry(() => import('./pages/PrivacyPage'));
const NotFoundPage = lazyWithRetry(() => import('./pages/NotFoundPage'));

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-gray-200 border-t-emerald-700" />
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

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans text-gray-900 overflow-x-clip">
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
