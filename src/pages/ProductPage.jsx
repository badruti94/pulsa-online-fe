import './ProductPage.css'
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from '../toast';
import api from '../api/axios';
import Layout from '../components/Layout';


function ProductPage() {
  const [searchParams] = useSearchParams();
  const typeFromUrl = searchParams.get('type');
  const categoryIdFromUrl = searchParams.get('categoryId');

  const [type, setType] = useState(typeFromUrl ?? '');
  const [categoryId, setCategoryId] = useState(categoryIdFromUrl ?? '');

  useEffect(() => {
    if (typeFromUrl) {
      setType(typeFromUrl);
      setCategoryId(categoryIdFromUrl ?? '');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('categories');
        const first = (res.data?.data ?? [])[0];
        if (!cancelled && first) {
          setType(first.slug ?? '');
          setCategoryId(first.id ?? '');
        }
      } catch { /* empty */ }
    })();

    return () => {
      cancelled = true;
    };
  }, [typeFromUrl, categoryIdFromUrl]);

  const navigate = useNavigate();


  const [noHp, setNoHp] = useState('');
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [orderLoading, setOrderLoading] = useState(false);


  const handleSelect = (item) => {
    if (item.status !== 'available') return;

    setSelectedProduct(selectedProduct?.code === item.code ? null : item);
  };

  const handleCheckProducts = async (e) => {
    e.preventDefault();
    if (!noHp) return;

    setLoadingProducts(true);
    setProducts([]);
    setSelectedProduct(null);

    try {
      const res = await api.get('products', {
        params: { phone_number: noHp, type }
      });

      setProducts(res.data.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal mengambil daftar layanan');
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleOrder = async () => {
    if (!selectedProduct) {
      toast.info('Pilih salah satu layanan terlebih dahulu');
      return;
    }

    const confirmed = window.confirm(
      `Buat pesanan?\n\n${selectedProduct.name} (${selectedProduct.code})\nNomor: ${noHp}\nHarga: Rp${Number(selectedProduct.price).toLocaleString('id-ID')}`,
    );
    if (!confirmed) return;

    setOrderLoading(true);

    try {
      const payload = {
        product: selectedProduct.name,
        product_code: selectedProduct.code,
        amount: selectedProduct.price,
        phone_number: noHp,
        category_id: categoryId
      };

      const res = await api.post('orders', payload);

      const orderId = res.data.data.orderId;
      navigate(`/orders/${orderId}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal membuat pesanan');
    } finally {
      setOrderLoading(false);
    }
  };

  return (
    <Layout>
      <div>
        <article style={{ maxWidth: '700px', margin: '3em auto' }}>
          <form onSubmit={handleCheckProducts}>
            <fieldset>
              <label>
                Nomor HP
                <input
                  type="text"
                  placeholder="Contoh: 089812314433"
                  value={noHp}
                  onChange={(e) => setNoHp(e.target.value)}
                  required
                />
              </label>
            </fieldset>


            <button type="submit" disabled={loadingProducts}>
              {loadingProducts ? 'Memuat...' : 'Cek Layanan'}
            </button>
          </form>
        </article>

        <hr />

        {!loadingProducts && products.length === 0 && (
          <p>Belum ada layanan. Masukkan nomor tujuan lalu tekan tombol cek layanan.</p>
        )}

        {products.length > 0 && (
          <>
            <div className='product-grid'>
              {products.map((item) => {
                const isAvailable = item.status === 'available';
                const isSelected = selectedProduct?.code === item.code;

                return (
                  <article
                    key={item.code}
                    onClick={() => handleSelect(item)}
                    className={`product-card ${!isAvailable ? 'disabled' : ''} ${isSelected ? 'selected' : ''}`}
                  >
                    <h4>{item.name}</h4>
                    <p>Rp {item.price.toLocaleString('id-ID')}</p>
                  </article>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '5em' }} >
              <button
                onClick={handleOrder}
                disabled={!selectedProduct || orderLoading}
                style={{ maxWidth: '700px' }} type="submit"
              >
                {orderLoading ? 'Memproses Order...' : 'Order Sekarang'}
              </button>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}

export default ProductPage;