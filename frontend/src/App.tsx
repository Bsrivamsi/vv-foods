import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { CatalogProvider } from './context/CatalogContext';
import { CartProvider } from './context/CartContext';
import { RequireAuth, RequireRole } from './components/guards';
import { PageLoader } from './components/ui';
import { CustomerLayout } from './features/customer/CustomerLayout';
import HomePage from './features/customer/HomePage';
import LoginPage from './features/customer/LoginPage';
import { MustChangePassword } from './components/MustChangePassword';
import { ContactPage, PrivacyPage, RefundPage, TermsPage } from './features/legal/LegalPages';

const CheckoutPage = lazy(() => import('./features/customer/CheckoutPage'));
const AddressesPage = lazy(() => import('./features/customer/AddressesPage'));
const OrdersPage = lazy(() => import('./features/customer/OrdersPage'));
const OrderTrackingPage = lazy(() => import('./features/customer/OrderTrackingPage'));
const ProfilePage = lazy(() => import('./features/customer/ProfilePage'));
const ForgotPasswordPage = lazy(() => import('./features/customer/ForgotPasswordPage'));
const AdminApp = lazy(() => import('./features/admin/AdminApp'));
const DeliveryApp = lazy(() => import('./features/delivery/DeliveryApp'));

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <CatalogProvider>
          <CartProvider>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route element={<CustomerLayout />}>
                  <Route index element={<HomePage />} />
                  <Route path="login" element={<LoginPage />} />
                  <Route path="register" element={<LoginPage initialMode="register" />} />
                  <Route path="forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="checkout" element={<RequireAuth><CheckoutPage /></RequireAuth>} />
                  <Route path="addresses" element={<RequireAuth><AddressesPage /></RequireAuth>} />
                  <Route path="orders" element={<RequireAuth><OrdersPage /></RequireAuth>} />
                  <Route path="orders/:id" element={<RequireAuth><OrderTrackingPage /></RequireAuth>} />
                  <Route path="profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
                  <Route path="privacy" element={<PrivacyPage />} />
                  <Route path="terms" element={<TermsPage />} />
                  <Route path="refund" element={<RefundPage />} />
                  <Route path="contact" element={<ContactPage />} />
                </Route>
                <Route path="admin/*" element={<RequireRole role="admin"><AdminApp /></RequireRole>} />
                <Route path="delivery/*" element={<RequireRole role="delivery"><DeliveryApp /></RequireRole>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            <MustChangePassword />
            <Toaster position="top-center" toastOptions={{ duration: 3500, style: { borderRadius: '12px', fontSize: '14px', fontWeight: 500 } }} />
          </CartProvider>
        </CatalogProvider>
      </AuthProvider>
    </HashRouter>
  );
}
