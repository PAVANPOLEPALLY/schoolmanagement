'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabase';

type Item = { id: string; title: string; body: string | null; audience: string; created_at: string };

export default function ParentAnnouncementsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('announcements')
      .select('*')
      .in('audience', ['all', 'parents'])
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setItems((data ?? []) as any);
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="h-64 rounded-lg bg-slate-100 animate-pulse" />;

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">School announcements</h1>
      {items.length ? items.map((a) => (
        <Card key={a.id}>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="font-medium">{a.title}</div>
              <span className="text-xs text-slate-400 shrink-0">{new Date(a.created_at).toLocaleDateString()}</span>
            </div>
            <p className="text-sm text-slate-600 mt-1">{a.body}</p>
            <Badge variant="outline" className="mt-2 capitalize text-xs">{a.audience === 'all' ? 'Everyone' : a.audience}</Badge>
          </CardContent>
        </Card>
      )) : (
        <div className="rounded-lg border bg-white p-10 text-center text-sm text-slate-500">No announcements yet.</div>
      )}
    </div>
  );
}
