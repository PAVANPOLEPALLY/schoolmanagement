'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useMySchool } from '@/lib/hooks';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

export default function SchoolSettingsPage() {
  const { school, reload } = useMySchool();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: '', phone: '', address: '', city: '', state: '', board: 'CBSE', logo_url: '', principal_name: '',
  });

  useEffect(() => {
    if (school) {
      setForm({
        name: school.name ?? '',
        phone: school.phone ?? '',
        address: school.address ?? '',
        city: school.city ?? '',
        state: school.state ?? '',
        board: school.board ?? 'CBSE',
        logo_url: school.logo_url ?? '',
        principal_name: school.principal_name ?? '',
      });
    }
  }, [school]);

  const save = async () => {
    if (!school) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('fn_update_own_school', {
        p_school_id: school.id,
        p_name: form.name || null,
        p_phone: form.phone || null,
        p_address: form.address || null,
        p_city: form.city || null,
        p_state: form.state || null,
        p_board: form.board || null,
        p_logo_url: form.logo_url || null,
        p_principal_name: form.principal_name || null,
      });
      if (error) { toast.error(error.message); return; }
      toast.success('School profile updated');
      reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>School information</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>School name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Board</Label>
            <select className="w-full rounded-md border px-3 py-2 text-sm bg-white" value={form.board}
              onChange={(e) => setForm({ ...form, board: e.target.value })}>
              {['CBSE', 'ICSE', 'State Board', 'Other'].map((b) => <option key={b}>{b}</option>)}
            </select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Address</Label>
            <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>City</Label>
            <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>State</Label>
            <Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Principal name</Label>
            <Input value={form.principal_name} onChange={(e) => setForm({ ...form, principal_name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Logo URL (optional)</Label>
            <Input value={form.logo_url} onChange={(e) => setForm({ ...form, logo_url: e.target.value })} placeholder="https://…" />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button onClick={save} disabled={busy || !form.name}>{busy ? 'Saving…' : 'Save changes'}</Button>
          </div>
        </CardContent>
      </Card>

      {school?.invite_code && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invite code</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600">
              Share this code with teachers and parents. They sign up on the login page with it and are
              linked to your school automatically.
            </p>
            <div className="mt-2 inline-block rounded-md border bg-slate-50 px-4 py-2 font-mono text-lg tracking-widest">
              {school.invite_code}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
