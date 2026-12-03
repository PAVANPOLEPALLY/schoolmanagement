'use client';

import { useMemo, useState } from 'react';
import { FileDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';
import { useChildren } from '@/app/parent/page';
import { supabase } from '@/lib/supabase';
import { fetchReportCard } from '@/lib/report';
import { generateReportCardPdf } from '@/lib/report-pdf';
import { toast } from 'sonner';

export default function ParentResultsPage() {
  const { children, loading } = useChildren();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const child = useMemo(
    () => children.find((c) => c.id === selectedId) ?? children[0],
    [children, selectedId]
  );

  const download = async () => {
    if (!child) return;
    setBusy(true);
    try {
      const data = await fetchReportCard(child.id);
      if (!data) { toast.error('No report card data available yet.'); return; }
      generateReportCardPdf(data);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-lg bg-slate-100 animate-pulse" />;
  }

  if (!children.length) {
    return (
      <div className="rounded-lg border bg-white p-10 text-center text-sm text-slate-500">
        No children linked to your account.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {children.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedId(c.id)}
            className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
              child?.id === c.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white hover:bg-slate-50'
            }`}
          >
            {c.full_name}
          </button>
        ))}
        <div className="flex-1" />
        <Button variant="outline" onClick={download} disabled={busy || !child}>
          <FileDown className="h-4 w-4 mr-1.5" />{busy ? 'Building…' : 'Download report card'}
        </Button>
      </div>

      <ResultDetails studentId={child.id} />
    </div>
  );
}

function ResultDetails({ studentId }: { studentId: string }) {
  const [rows, setRows] = useState<{ exam: string; term: string; subject: string; pct: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useMemo(() => {
    setLoading(true);
    supabase
      .from('student_marks')
      .select('marks, is_absent, examinations!inner(term, max_marks, is_published, subjects(name))')
      .eq('student_id', studentId)
      .eq('examinations.is_published', true)
      .then(({ data }) => {
        const list = (data ?? []) as any[];
        setRows(
          list
            .filter((m) => !m.is_absent && m.marks !== null)
            .map((m) => ({
              exam: m.examinations.term.toUpperCase(),
              term: m.examinations.term,
              subject: m.examinations.subjects?.name ?? '',
              pct: Math.round((Number(m.marks) / Number(m.examinations.max_marks)) * 100),
            }))
        );
        setLoading(false);
      });
  }, [studentId]);

  const bySubject = new Map<string, { term: string; pct: number }[]>();
  for (const r of rows) {
    const arr = bySubject.get(r.subject) ?? [];
    arr.push({ term: r.exam, pct: r.pct });
    bySubject.set(r.subject, arr);
  }

  if (loading) return <div className="h-64 rounded-lg bg-slate-100 animate-pulse" />;
  if (!rows.length) {
    return (
      <div className="rounded-lg border bg-white p-10 text-center text-sm text-slate-500">
        No published results yet for this child.
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle className="text-base">Subject performance (%)</CardTitle></CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={[...bySubject.entries()].map(([s, v]) => ({
              subject: s,
              ...Object.fromEntries(v.map((x) => [x.term, x.pct])),
            }))}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="subject" fontSize={11} />
              <YAxis domain={[0, 100]} fontSize={11} />
              <Tooltip />
              {[...new Set(rows.map((r) => r.exam))].map((term, i) => (
                <Bar key={term} dataKey={term} fill={['#2563eb', '#60a5fa', '#93c5fd', '#1d4ed8'][i % 4]} radius={[3, 3, 0, 0]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">All published marks</CardTitle></CardHeader>
        <CardContent className="max-h-72 overflow-y-auto">
          <div className="space-y-1.5">
            {rows.map((r, i) => (
              <div key={i} className="flex items-center justify-between rounded-md border px-3 py-1.5 text-sm">
                <span className="font-medium">{r.subject}</span>
                <span className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">{r.exam}</Badge>
                  <span className="font-semibold">{r.pct}%</span>
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
