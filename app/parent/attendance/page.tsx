'use client';

import { useEffect, useState } from 'react';
import { useChildren } from '@/app/parent/page';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabase';

export default function ParentAttendancePage() {
  const { children, loading: childrenLoading } = useChildren();
  const [rows, setRows] = useState<{ date: string; status: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const child = children[0];

  useEffect(() => {
    if (!child) return;
    setLoading(true);
    supabase
      .from('attendance')
      .select('attendance_date, status')
      .eq('student_id', child.id)
      .order('attendance_date', { ascending: false })
      .limit(60)
      .then(({ data }) => {
        setRows((data ?? []) as any);
        setLoading(false);
      });
  }, [child?.id]);

  if (childrenLoading || loading) {
    return <div className="h-64 rounded-lg bg-slate-100 animate-pulse" />;
  }
  if (!child) {
    return <div className="rounded-lg border bg-white p-10 text-center text-sm text-slate-500">No children linked to your account.</div>;
  }

  const counts = rows.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">Attendance — {child.full_name}</h1>
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        {['present', 'absent', 'late', 'half_day'].map((st) => (
          <Card key={st}>
            <CardContent className="pt-4 text-center">
              <div className="text-2xl font-bold">{counts[st] ?? 0}</div>
              <Badge variant="outline" className="mt-1 capitalize text-xs">{st.replace('_', ' ')}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Daily record (last 60 days)</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((r) => (
              <div key={r.date} className="flex items-center justify-between rounded-md border px-3 py-1.5 text-sm">
                <span className="text-slate-600">{r.date}</span>
                <Badge
                  className={
                    r.status === 'present' ? 'bg-green-100 text-green-800 hover:bg-green-100' :
                    r.status === 'absent' ? 'bg-red-100 text-red-800 hover:bg-red-100' :
                    r.status === 'late' ? 'bg-amber-100 text-amber-800 hover:bg-amber-100' :
                    'bg-slate-200 text-slate-700 hover:bg-slate-200'
                  }
                >
                  {r.status.replace('_', ' ')}
                </Badge>
              </div>
            ))}
            {!rows.length && <p className="text-sm text-slate-500">No attendance records yet.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
