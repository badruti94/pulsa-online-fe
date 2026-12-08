import './Home.css'
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../src/api/axios';
import Layout from '../components/Layout';
import { toast } from '../toast';

function Home() {
  const [categories, setCategories] = useState([]);
  const navigate = useNavigate();
  const token = localStorage.getItem('token');


  useEffect(() => {
    api.get('categories')
      .then((response) => {
        setCategories(response.data.data);
      })
      .catch(() => {
        toast.error('Gagal mengambil data kategori');
      });
  }, []);

  const handleCategoryClick = (category) => {
    if (!token) {
      navigate('/login');
    } else {
      navigate(`/products?type=${category.slug}&categoryId=${category.id}`);
    }
  };



  return (
    <Layout>
      <h3>Daftar Produk PPOB</h3>

      <div className='product-grid'>
        {categories.length === 0 && (
          <p>Belum ada kategori yang bisa ditampilkan.</p>
        )}
        {categories.map((category) => (
          <article
            key={category.id}
            onClick={() => handleCategoryClick(category)}
          >
            <h4>{category.name}</h4>
            <p>{category.description}</p>
          </article>
        ))}
      </div>
    </Layout>
  );
}

export default Home;