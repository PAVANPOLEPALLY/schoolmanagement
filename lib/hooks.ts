import { useCallback, useEffect, useState } from 'react';
import { supabase, type School } from '@/lib/supabase';
import { getMembership, type Membership } from '@/lib/supabase';

export { supabase };
export type { School };

export function useMySchool() {
  const [school, setSchool] = useState<School | null>(null);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const m = await getMembership();
    setMembership(m);
    if (m) {
      const { data } = await supabase.from('schools').select('*').eq('id', m.school_id).maybeSingle();
      setSchool(data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { school, membership, loading, reload: load };
}

export function useSchoolData<T>(table: string, query?: (q: any) => any) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase.from(table).select('*');
    if (query) q = query(q);
    const { data: rows } = await q;
    setData((rows ?? []) as T[]);
    setLoading(false);
  }, [table, query]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, reload: load };
}
