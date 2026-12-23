import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { sharedWebinars, legacyWebinars, webinarRow } from '../utils/webinars';

export function useWebinars(enabled) {
  const [sources, setSources] = useState({});
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30000);
    const stops = [sharedWebinars, legacyWebinars].map(source =>
      onSnapshot(collection(db, source), snapshot => {
        const docs = snapshot.docs.map(d => ({ id: d.id, data: d.data() }));
        setSources(old => ({ ...old, [source]: docs }));
      }, () => setSources(old => ({ ...old, [source]: null })))
    );
    return () => {
      clearInterval(timer);
      stops.forEach(stop => stop());
    };
  }, [enabled]);

  return useMemo(() => {
    const rows = [sharedWebinars, legacyWebinars].flatMap(source =>
      (sources[source] || [])
        .filter(({ data }) => source !== legacyWebinars || !data.publishedWebinarId)
        .map(({ id, data }) => webinarRow(source, id, data, now))
    );
    return { rows, error: Object.values(sources).includes(null) };
  }, [sources, now]);
}
