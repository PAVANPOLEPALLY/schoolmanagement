'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabase';

type Item = { id: string; title: string; description: string | null; due_date: string | null; classes?: { name: string } | null; subjects?: { name: string } | null };

export default function ParentHomeworkPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('homework')
      .select('*, classes(name), subjects(name)')
      .order('due_date', { ascending: true })
      .then(({ data }) => {
        setItems((data ?? []) as any);
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="h-64 rounded-lg bg-slate-100 animate-pulse" />;

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Homework</h1>
      {items.length ? items.map((h) => (
        <Card key={h.id}>
          <CardContent className="pt-4 flex items-start justify-between gap-3">
            <div>
              <div className="font-medium">{h.title}</div>
              <div className="text-sm text-slate-600">{h.description}</div>
              <div className="text-xs text-slate-400 mt-1">
                {[h.classes?.name, h.subjects?.name].filter(Boolean).join(' · ')}
              </div>
            </div>
            {h.due_date && <Badge variant="outline" className="shrink-0">Due {h.due_date}</Badge>}
          </CardContent>
        </Card>
      )) : (
        <div className="rounded-lg border bg-white p-10 text-center text-sm text-slate-500">No homework posted yet.</div>
      )}
    </div>
  );
}
