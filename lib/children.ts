'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase, getMembership } from '@/lib/supabase';
import type { Student } from '@/lib/types';

export interface Child extends Student {
  attendancePct: number | null;
  latestPercent: number | null;
}

export function useChildren() {
  const [children, setChildren] = useState<Child[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const membership = await getMembership();
    if (!membership) { setLoading(false); return; }
    const { data: p } = await supabase
      .from('parents').select('id').eq('user_id', membership.user_id).maybeSingle();
    if (!p) { setLoading(false); return; }
    const { data: links } = await supabase
      .from('student_parents').select('student_id').eq('parent_id', p.id);
    const ids = (links ?? []).map((l) => l.student_id);
    if (!ids.length) { setChildren([]); setLoading(false); return; }
    const { data: st } = await supabase
      .from('students').select('*').in('id', ids).order('full_name');
    const list = (st ?? []) as Student[];

    const enriched: Child[] = [];
    for (const s of list) {
      const [{ data: att }, { data: marks }] = await Promise.all([
        supabase.from('attendance').select('status').eq('student_id', s.id),
        supabase
          .from('student_marks')
          .select('marks, is_absent, examinations!inner(max_marks, is_published)')
          .eq('student_id', s.id)
          .eq('examinations.is_published', true),
      ]);
      const attList = att ?? [];
      const pct = attList.length
        ? (attList.filter((a) => a.status === 'present' || a.status === 'late').length / attList.length) * 100
        : null;
      let latest: number | null = null;
      if (marks && marks.length) {
        const percents = (marks as any[])
          .filter((m) => !m.is_absent && m.marks !== null)
          .map((m) => (Number(m.marks) / Number(m.examinations.max_marks)) * 100);
        latest = percents.length ? percents.reduce((a, b) => a + b, 0) / percents.length : null;
      }
      enriched.push({ ...s, attendancePct: pct, latestPercent: latest });
    }
    setChildren(enriched);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  return { children, loading };
}
