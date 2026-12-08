import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyRegister from './pages/VerifyRegister';
import ForgetPassword from './pages/ForgetPassword';
import ResetPassword from './pages/ResetPassword';
import OrderDetail from './pages/OrderDetail';
import OrderList from './pages/OrderList';
import ProductPage from './pages/ProductPage';
import AdminCategory from './pages/AdminCategory';
import ToastHost from './components/ToastHost';

const PrivateRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  return token ? children : <Navigate to="/login" />;
};
const AdminRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');

  if (!token) return <Navigate to="/login" />;

  if (role !== 'admin')
    return (
      <div style={{ maxWidth: '600px', margin: '4em auto', textAlign: 'center' }}>
        <h2>Akses ditolak</h2>
        <p>Halaman ini hanya untuk admin. Akun yang sedang masuk tidak punya akses.</p>
        <a href="/">Kembali ke halaman utama</a>
      </div>
    );

  return children;
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/register/verify" element={<VerifyRegister />} />
        <Route path="/forget-password" element={<ForgetPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/products" element={<PrivateRoute><ProductPage /></PrivateRoute>} />
        <Route path="/orders/:id" element={<PrivateRoute><OrderDetail /></PrivateRoute>} />
        <Route path="/orders" element={<PrivateRoute><OrderList /></PrivateRoute>} />
        <Route path="/categories" element={<AdminRoute><AdminCategory /></AdminRoute>} />

      </Routes>
      <ToastHost />
    </BrowserRouter>
  );
}

export default App;