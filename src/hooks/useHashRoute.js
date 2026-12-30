import { useState, useEffect, useCallback } from 'react';
import { PAGES } from '../data/mockData';

function getPageFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  return PAGES.includes(raw) ? raw : 'home';
}

export function useHashRoute() {
  const [page, setPage] = useState(getPageFromHash);

  useEffect(() => {
    const onHashChange = () => {
      setPage(getPageFromHash());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((name) => {
    const target = PAGES.includes(name) ? name : 'home';
    const nextHash = `#/${target}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      setPage(target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  return [page, navigate];
}
