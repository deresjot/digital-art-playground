import { useEffect, useState } from 'react';

import { fetchSlides } from '../api/slides';

export function useSlides({ blog, limit } = {}) {
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadSlides() {
      setLoading(true);

      try {
        const data = await fetchSlides({ blog, limit });

        if (!active) {
          return;
        }

        setSlides(data);
        setError('');
      } catch (loadError) {
        if (!active) {
          return;
        }

        console.error('Error fetching slides:', loadError);
        setError(loadError.message || 'Failed to fetch slides.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadSlides();

    return () => {
      active = false;
    };
  }, [blog, limit]);

  return {
    slides,
    loading,
    error,
  };
}
