'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GraduationCap, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase, getMembership, homePathForRole } from '@/lib/supabase';
import { toast } from 'sonner';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        toast.error(error.message);
        return;
      }
      const membership = await getMembership();
      if (!membership) {
        toast.error('No account membership found. Contact your school admin.');
        await supabase.auth.signOut();
        return;
      }
      const { data: school } = await supabase
        .from('schools')
        .select('status')
        .eq('id', membership.school_id)
        .maybeSingle();

      if (membership.role !== 'super_admin' && school && school.status !== 'active') {
        toast.error(
          school.status === 'pending'
            ? 'Your school registration is still pending approval.'
            : 'Your school account is not active. Contact the platform team.'
        );
        await supabase.auth.signOut();
        return;
      }

      toast.success('Signed in');
      router.push(homePathForRole(membership.role));
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2 mb-6">
          <GraduationCap className="h-8 w-8 text-blue-600" />
          <span className="text-2xl font-bold text-slate-900">SchoolStack</span>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Sign in</CardTitle>
            <CardDescription>Use your school, staff, parent or platform credentials.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@school.edu"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Sign in
              </Button>
            </form>
            <p className="mt-4 text-center text-sm text-slate-500">
              New school?{' '}
              <Link href="/register-school" className="text-blue-600 hover:underline font-medium">
                Register here
              </Link>
            </p>
          </CardContent>
        </Card>
        <div className="mt-6 rounded-lg border bg-white p-4 text-xs text-slate-600 space-y-1">
          <p className="font-semibold text-slate-700">Demo accounts (password: Password123!)</p>
          <p>Super Admin — platform-owner@demo.edu</p>
          <p>School Admin — admin@sunrise.edu</p>
          <p>Teacher — teacher.sunitha@sunrise.edu</p>
          <p>Parent — parent@sunrise.edu</p>
        </div>
      </div>
    </div>
  );
}
