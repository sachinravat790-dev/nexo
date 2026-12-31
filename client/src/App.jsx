import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import CartDrawer from './components/cart/CartDrawer';
import Home from './pages/Home';
import Auth from './pages/Auth';
import StudentVerification from './pages/StudentVerification';
import VerifyStudents from './pages/admin/VerifyStudents';
import AdminDashboard from './pages/admin/AdminDashboard';
import CatalogAdmin from './pages/admin/CatalogAdmin';
import SellerDashboard from './pages/seller/SellerDashboard';
import Checkout from './pages/Checkout';
import MyOrders from './pages/MyOrders';
import ProductDetails from './pages/ProductDetails';
import SearchResults from './pages/SearchResults';
import BargainChats from './pages/BargainChats';

function App() {
  return (
    <Router>
      <AuthProvider>
        <CartProvider>
          <Routes>
            {/* 1. Main Home Storefront */}
            <Route path="/" element={<Home />} />

            {/* 2. Flipkart-Style Product Details Page (PDP) */}
            <Route path="/product/:id" element={<ProductDetails />} />

            {/* Smart Search Results Page */}
            <Route path="/search" element={<SearchResults />} />

            {/* 3. Authentication (Login / Register) */}
            <Route path="/login" element={<Auth />} />
            <Route path="/signup" element={<Auth />} />

            {/* 3. Student Verification Form */}
            <Route path="/student-verify" element={<StudentVerification />} />

            {/* 4. Campus Checkout (Day 7) */}
            <Route path="/checkout" element={<Checkout />} />

            {/* 5. Order Tracking & Buyer Bargains */}
            <Route path="/orders" element={<MyOrders />} />
            <Route path="/bargains" element={<BargainChats />} />

            {/* 6. Seller & Admin Portals */}
            <Route path="/seller/dashboard" element={<SellerDashboard />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/catalog" element={<CatalogAdmin />} />
            <Route path="/admin/verify-students" element={<VerifyStudents />} />
          </Routes>
          <CartDrawer />
        </CartProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;