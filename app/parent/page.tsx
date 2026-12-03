'use client';

import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Award, ClipboardList, User } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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

export default function ParentDashboard() {
  const { children, loading } = useChildren();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My children</h1>
        <p className="text-sm text-slate-500 mt-1">Attendance and latest results at a glance.</p>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-40 rounded-lg bg-slate-100 animate-pulse" />
          <div className="h-40 rounded-lg bg-slate-100 animate-pulse" />
        </div>
      ) : children.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {children.map((c) => (
            <Card key={c.id}>
              <CardHeader className="flex flex-row items-center gap-3 pb-2">
                <div className="rounded-full bg-blue-50 p-2.5">
                  <User className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <CardTitle className="text-base">{c.full_name}</CardTitle>
                  <p className="text-xs text-slate-500">{c.admission_number}</p>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="rounded-md bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">Attendance</div>
                    <div className="text-xl font-bold">{c.attendancePct !== null ? `${c.attendancePct.toFixed(0)}%` : '—'}</div>
                  </div>
                  <div className="rounded-md bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">Avg. score</div>
                    <div className="text-xl font-bold">{c.latestPercent !== null ? `${c.latestPercent.toFixed(0)}%` : '—'}</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" asChild>
                    <a href="/parent/results"><Award className="h-3.5 w-3.5 mr-1" />Results</a>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <a href="/parent/attendance"><CalendarCheck className="h-3.5 w-3.5 mr-1" />Attendance</a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border bg-white p-10 text-center text-sm text-slate-500">
          No children linked to your account yet. Please contact the school office.
        </div>
      )}
    </div>
  );
}
