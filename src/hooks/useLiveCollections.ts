import { useState, useEffect } from 'react';

export function useLiveCollections() {
  const [liveCollections, setLiveCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchLiveCollections();
  }, []);

  const fetchLiveCollections = async () => {
    try {
      setLoading(true);
      setError(null);

      // Collections table doesn't exist, return empty array
      setLiveCollections([]);
    } catch (err) {
      console.error('Error fetching live collections:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch live collections');
    } finally {
      setLoading(false);
    }
  };

  return {
    liveCollections,
    loading,
    error,
    refetch: fetchLiveCollections,
  };
}