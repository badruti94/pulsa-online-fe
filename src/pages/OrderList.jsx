import Layout from '../components/Layout';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../src/api/axios';

function OrderList() {
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, totalPages: 1 });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();

  const [categoryName, setCategoryName] = useState('');
  const [deliveredStatus, setDeliveredStatus] = useState('');
  const [page, setPage] = useState(1);

  const [appliedFilters, setAppliedFilters] = useState({
    categoryName: '',
    deliveredStatus: '',
  });

  const fetchCategories = useCallback(async () => {
    const res = await api.get('categories');
    setCategories(res.data.data || []);
  }, [])

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const params = {
        page,
        limit: 10,
      };

      if (appliedFilters.categoryName) params.category_name = appliedFilters.categoryName;
      if (appliedFilters.deliveredStatus) params.delivered_status = appliedFilters.deliveredStatus;

      const res = await api.get('orders', {
        params,
      });

      setOrders(res.data.data.items || []);
      setMeta(res.data.data.meta || { page: 1, limit: 10, totalPages: 1 });
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Gagal memuat daftar pesanan');
    } finally {
      setLoading(false);
    }
  }, [page, appliedFilters]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedFilters({
      categoryName,
      deliveredStatus,
    });
  };

  return (
    <Layout>
      <h3>Riwayat Pesanan</h3>

      <form onSubmit={handleFilterSubmit}>
        <fieldset role="group">
          <select
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            aria-label="Kategori"
          >
            <option value="">-- Semua Kategori --</option>
            {categories.map((category) => (<option key={category.id} value={category.name}>{category.name}</option>))}

          </select>

          <select
            value={deliveredStatus}
            onChange={(e) => setDeliveredStatus(e.target.value)}
            aria-label="Status Pengiriman"
          >
            <option value="">-- Semua Status --</option>
            <option value="unsent">Unsent</option>
            <option value="waiting">Waiting</option>
            <option value="success">Success</option>
          </select>

          <button type="submit" style={{ width: 'auto' }}>
            Filter
          </button>
        </fieldset>
      </form>

      <br />

      {errorMsg && <p style={{ color: 'red' }}>{errorMsg}</p>}

      {loading ? <p>Memuat data pesanan...</p> : (
        <div>
          {orders.length === 0 ?
            (<p style={{ textAlign: 'center' }}>Tidak ada pesanan ditemukan</p>)
            :
            orders.map((order) => (
              <article
                key={order.id}
                onClick={() => navigate(`/orders/${order.id}`)}
                style={{ cursor: 'pointer' }}
              >
                <p style={{ fontWeight: 'bold' }}>{order.category_name} {order.product}</p>
                <small>Status Pembayaran: {order.payment_status}. Status Pengiriman: {order.delivered_status}</small>
                <p style={{ textAlign: 'right' }} >Rp {order.total_payment?.toLocaleString('id-ID')}</p>
              </article>
            ))}
        </div>
      )}

      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        margin: '80px',
        gap: '12px'
      }}>
        <button
          disabled={page <= 1}
          onClick={() => setPage((prev) => prev - 1)}
        >
          Sebelumnya
        </button>
        <span style={{ margin: '0 10px' }}>
          Halaman {meta.page} dari {meta.totalPages}
        </span>
        <button
          disabled={page >= meta.totalPages}
          onClick={() => setPage((prev) => prev + 1)}
        >
          Selanjutnya
        </button>
      </div>
    </Layout>
  );
}

export default OrderList;