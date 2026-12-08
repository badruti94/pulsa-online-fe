import Layout from '../components/Layout';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import api, { baseURL } from '../../src/api/axios';
import { toast } from '../toast';
import { QRCodeSVG } from 'qrcode.react';
import { io } from 'socket.io-client';

function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failedStatus, setFailedStatus] = useState(false);
  const hasToastedStatus = useRef(false);

  const fetchOrderDetail = useCallback(async () => {
    try {
      const res = await api.get(`orders/${id}`);
      setOrder(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal memuat detail pesanan');
    }
  }, [id]);

  const fetchOrderStatus = useCallback(async () => {
    try {
      const res = await api.get(`orders/${id}/status`);
      setStatusData(res.data.data);
      setFailedStatus(false);
      hasToastedStatus.current = false;
    } catch (err) {
      console.error('Gagal mengambil status order:', err);
      setFailedStatus(true);
      if (!hasToastedStatus.current) {
        hasToastedStatus.current = true;
        toast.error('Status pesanan gagal diperbarui — mencoba lagi otomatis.');
      }
    }
  }, [id]);

  useEffect(() => {
    const initData = async () => {
      setLoading(true);
      await Promise.all([fetchOrderDetail(), fetchOrderStatus()]);
      setLoading(false);
    };

    initData();

    const socket = io(baseURL, {
      auth: {
        token: localStorage.getItem('token'),
      },
      autoConnect: true,
    })

    socket.on('order.detail', (data) => {
      console.log('Realtime socket order.detail event:', data);

      fetchOrderStatus();
    });

    const interval = setInterval(() => {
      fetchOrderStatus();
    }, 5000);

    return () => {
      clearInterval(interval);
      socket.disconnect();
    };
  }, [id, fetchOrderDetail, fetchOrderStatus]);

  if (loading) return <Layout><div>Memuat detail pesanan...</div></Layout>;
  if (!order) return <Layout><div>Pesanan tidak ditemukan.</div></Layout>;

  return (
    <Layout>

      <h3 style={{ textAlign: 'center' }}>Detail Pesanan</h3>
      {failedStatus && (
        <p style={{ color: '#b91c1c', textAlign: 'center' }}>
          Status terakhir gagal diambil dari server; status di bawah mungkin belum terbaru.
        </p>
      )}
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
            
            return <QrCode order={order} orderId={order.id ?? id} />
          })()
        }
      </div>

    </Layout>
  );
}


function QrCode({ order, orderId }) {
  const qrWrapperRef = useRef(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownloadQr = async () => {
    const svgElement = qrWrapperRef.current?.querySelector('svg');

    if (!svgElement) {
      toast.error('QR belum tersedia untuk diunduh.');
      return;
    }

    setIsDownloading(true);

    let svgObjectUrl = '';
    let pngObjectUrl = '';

    try {
      const size = Number(svgElement.getAttribute('width')) || 200;

      const svgClone = svgElement.cloneNode(true);
      svgClone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      svgClone.setAttribute('width', String(size));
      svgClone.setAttribute('height', String(size));
      svgClone.removeAttribute('style');

      svgObjectUrl = URL.createObjectURL(
        new Blob([new XMLSerializer().serializeToString(svgClone)], {
          type: 'image/svg+xml;charset=utf-8',
        }),
      );

      const image = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('QR gagal dirender menjadi gambar'));
        img.src = svgObjectUrl;
      });

      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = size * scale;
      canvas.height = size * scale;

      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      const pngBlob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('PNG gagal dibuat dari canvas'))),
          'image/png',
        );
      });

      pngObjectUrl = URL.createObjectURL(pngBlob);

      const link = document.createElement('a');
      link.href = pngObjectUrl;
      link.download = `order-${orderId}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      toast.error(`Gagal mengunduh QR: ${err.message}`);
    } finally {
      if (svgObjectUrl) URL.revokeObjectURL(svgObjectUrl);
      if (pngObjectUrl) setTimeout(() => URL.revokeObjectURL(pngObjectUrl), 10000);
      setIsDownloading(false);
    }
  };

  return (
    <>
      <div
        ref={qrWrapperRef}
        style={{ padding: '10px', background: 'white', borderRadius: '8px', display: 'inline-block' }}
      >
        <QRCodeSVG
          value={order.payment_number}
          size={200}
          marginSize={4}
          style={{ height: 'auto', maxWidth: '100%', width: '100%' }}
        />
      </div>

      <button
        type="button"
        onClick={handleDownloadQr}
        disabled={isDownloading}
        style={{ width: 'auto', margin: 0 }}
      >
        {isDownloading ? 'Menyiapkan QR...' : 'Unduh QR (PNG)'}
      </button>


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