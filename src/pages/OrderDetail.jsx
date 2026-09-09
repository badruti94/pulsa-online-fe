import Layout from '../components/Layout';
import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import api, { baseURL } from '../../src/api/axios';
import { QRCodeSVG } from 'qrcode.react';
import { io } from 'socket.io-client';

function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchOrderDetail = useCallback(async () => {
    try {
      const res = await api.get(`orders/${id}`);
      setOrder(res.data.data);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Gagal memuat detail pesanan');
    }
  }, [id]);

  const fetchOrderStatus = useCallback(async () => {
    try {
      const res = await api.get(`orders/${id}/status`);
      setStatusData(res.data.data);
    } catch (err) {
      console.error('Gagal mengambil status order:', err);
    }
  }, [id]);

  useEffect(() => {
    const initData = async () => {
      setLoading(true);
      await Promise.all([fetchOrderDetail(), fetchOrderStatus()]);
      setLoading(false);
    };

    initData();

    const userId = localStorage.getItem('userId');
    const socket = io(baseURL, {
      extraHeaders: {
        'user_id': userId,
      },
      autoConnect: true,
    })

    socket.on('order.detail', (data) => {
      console.log('Realtime socket order.detail event:', data);

      fetchOrderStatus();
    });

    return () => {
      socket.disconnect();
    };
  }, [id, fetchOrderDetail, fetchOrderStatus]);

  if (loading) return <Layout><div>Memuat detail pesanan...</div></Layout>;
  if (errorMsg) return <Layout><div style={{ color: 'red' }}>{errorMsg}</div></Layout>;
  if (!order) return <Layout><div>Pesanan tidak ditemukan.</div></Layout>;

  return (
    <Layout>

      <h3 style={{ textAlign: 'center' }}>Detail Pesanan</h3>
      <table style={{ maxWidth: '700px', marginTop: '4em' }}>
        <tbody>
          <tr>
            <td>Produk</td>
            <td>{order.product}</td>
          </tr>
          <tr>
            <td>No HP</td>
            <td>{order.phone_number}</td>
          </tr>
          <tr>
            <td>Harga</td>
            <td>Rp {order.amount?.toLocaleString('id-ID')}</td>
          </tr>
          <tr>
            <td>Total Bayar</td>
            <td>Rp {order.total_payment?.toLocaleString('id-ID')}</td>
          </tr>
        </tbody>
      </table>

      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: '0.75rem',
        margin: '4rem 0'
      }}>
        <h5 style={{ margin: 0 }}>Scan QRIS untuk Pembayaran</h5>

        <p style={{ margin: 0, fontWeight: 'bold' }}>
          Total Harga: Rp {order.total_payment?.toLocaleString('id-ID')}
        </p>

        {
          (() => {

            if(statusData?.deliveredStatus === 'failed'){
              return <StatusDeliveredFailed />
            }

            if(statusData?.deliveredStatus === 'success'){
              return <StatusDeliveredSuccess />
            }

            if(statusData?.paymentStatus === 'completed'){
              return <StatusPaymentSuccess />
            }
            
            return <QrCode order={order} />
          })()
        }
      </div>

    </Layout>
  );
}


function QrCode({ order }) {
  return (
    <>
      <div style={{ padding: '10px', background: 'white', borderRadius: '8px', display: 'inline-block' }}>
        <QRCodeSVG
          value={order.payment_number}
          size={200}
          style={{ height: 'auto', maxWidth: '100%', width: '100%' }}
        />
      </div>
      <small>
        Bayar sebelum {new Date(order.expired_at).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' })}
      </small>
    </>
  )
}

function StatusPaymentSuccess() {
  return (
    <div style={{ margin: '0.5em 0' }}>
      <h4 style={{ color: '#2A7C13' }}>Pembayaran berhasil</h4>
      <small>Pesanan sedang diproses. Silahkan tunggu</small>
    </div>
  )
}

function StatusDeliveredSuccess() {
  return (
    <div style={{ margin: '0.5em 0' }}>
      <h4 style={{ color: '#118AB2' }}>Produk berhasil dikirim</h4>
    </div>
  )
}

function StatusDeliveredFailed() {
  return (
    <div style={{ margin: '0.5em 0' }}>
      <h4 style={{ color: '#D96868' }}>Produk gagal dikirim. Silahkan hubungi Admin</h4>
    </div>
  )
}

export default OrderDetail;