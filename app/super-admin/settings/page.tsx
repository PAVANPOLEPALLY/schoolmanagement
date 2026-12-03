'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useMySchool } from '@/lib/hooks';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

interface PlatformSetting {
  key: string;
  value: string | null;
  label: string;
  placeholder: string;
}

const DEFAULT_SETTINGS: PlatformSetting[] = [
  { key: 'support_email', value: null, label: 'Support email', placeholder: 'support@yourplatform.com' },
  { key: 'support_phone', value: null, label: 'Support phone', placeholder: '+91 …' },
  { key: 'trial_days', value: null, label: 'Trial length (days)', placeholder: '14' },
];

export default function SuperAdminSettingsPage() {
  const { school, loading } = useMySchool();
  const [settings, setSettings] = useState<PlatformSetting[]>(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!school) return;
    supabase
      .from('platform_settings')
      .select('key, value')
      .then(({ data }) => {
        const map = new Map(((data ?? []) as { key: string; value: string }[]).map((r) => [r.key, r.value]));
        setSettings((prev) => prev.map((s) => ({ ...s, value: map.get(s.key) ?? s.value })));
      });
  }, [school?.id]);

  const save = async () => {
    setSaving(true);
    for (const s of settings) {
      if (s.value === null || s.value === '') continue;
      const { error } = await supabase
        .from('platform_settings')
        .upsert({ key: s.key, value: s.value }, { onConflict: 'key' });
      if (error) { toast.error(`${s.label}: ${error.message}`); setSaving(false); return; }
    }
    setSaving(false);
    toast.success('Settings saved');
  };

  if (loading) return <div className="h-64 rounded-lg bg-slate-100 animate-pulse" />;

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Platform settings</h1>
        <p className="text-sm text-slate-500 mt-1">Contact details shown to schools, and trial defaults.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Owner account</CardTitle></CardHeader>
        <CardContent className="text-sm">
          <div className="flex justify-between items-center py-1.5">
            <span className="text-slate-500">Platform name</span>
            <span className="font-medium">{school?.name ?? '—'}</span>
          </div>
          <div className="flex justify-between items-center py-1.5">
            <span className="text-slate-500">Email</span>
            <span className="font-medium">{school?.email ?? '—'}</span>
          </div>
          <div className="flex justify-between items-center py-1.5">
            <span className="text-slate-500">Role</span>
            <Badge>Super admin</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Global configuration</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {settings.map((s, i) => (
            <div key={s.key} className="space-y-1">
              <Label>{s.label}</Label>
              <Input
                value={s.value ?? ''}
                placeholder={s.placeholder}
                onChange={(e) => setSettings((prev) =>
                  prev.map((p, j) => (j === i ? { ...p, value: e.target.value } : p))
                )}
              />
            </div>
          ))}
          <div className="pt-2">
            <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
