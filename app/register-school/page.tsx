'use client';

import { useState } from 'react';
import Link from 'next/link';
import { GraduationCap, Loader2, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

const BOARDS = ['CBSE', 'ICSE', 'State Board', 'Other'];
const CLASS_OPTIONS = ['1-5', '1-7', '1-8', '1-10'];

export default function RegisterSchoolPage() {
  const [step, setStep] = useState<'form' | 'done'>('form');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    schoolName: '',
    schoolEmail: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    board: 'CBSE',
    classesOffered: '1-10',
    adminName: '',
    adminEmail: '',
    password: '',
  });

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: form.adminEmail,
        password: form.password,
        options: {
          data: {
            registration_flow: 'school_admin',
            school_name: form.schoolName,
            school_email: form.schoolEmail,
            phone: form.phone,
            address: form.address,
            city: form.city,
            state: form.state,
            board: form.board,
            classes_offered: form.classesOffered,
            admin_name: form.adminName,
            full_name: form.adminName,
          },
        },
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      setStep('done');
    } finally {
      setBusy(false);
    }
  };

  if (step === 'done') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="pt-8 pb-8">
            <CheckCircle2 className="h-14 w-14 text-green-600 mx-auto" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">Registration submitted</h1>
            <p className="mt-2 text-sm text-slate-600">
              Your school is now awaiting approval from the platform team. You will be able to sign in
              and configure your school once it is approved.
            </p>
            <Button className="mt-6" asChild>
              <Link href="/login">Back to login</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-center gap-2 mb-6">
          <GraduationCap className="h-7 w-7 text-blue-600" />
          <span className="text-xl font-bold text-slate-900">SchoolStack</span>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Register your school</CardTitle>
            <CardDescription>
              Tell us about your school and create the administrator account. Your school goes live
              after a quick verification by our team.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>School name</Label>
                <Input required value={form.schoolName} onChange={(e) => set('schoolName')(e.target.value)} placeholder="Sunrise Public School" />
              </div>
              <div className="space-y-1.5">
                <Label>School email</Label>
                <Input required type="email" value={form.schoolEmail} onChange={(e) => set('schoolEmail')(e.target.value)} placeholder="office@yourschool.edu" />
              </div>
              <div className="space-y-1.5">
                <Label>Phone number</Label>
                <Input required value={form.phone} onChange={(e) => set('phone')(e.target.value)} placeholder="+91 98xxx xxxxx" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Address</Label>
                <Textarea required value={form.address} onChange={(e) => set('address')(e.target.value)} placeholder="Street, area" rows={2} />
              </div>
              <div className="space-y-1.5">
                <Label>City</Label>
                <Input required value={form.city} onChange={(e) => set('city')(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>State</Label>
                <Input required value={form.state} onChange={(e) => set('state')(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Board</Label>
                <Select value={form.board} onValueChange={set('board')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {BOARDS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Classes offered</Label>
                <Select value={form.classesOffered} onValueChange={set('classesOffered')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CLASS_OPTIONS.map((c) => <SelectItem key={c} value={c}>Classes {c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Administrator name</Label>
                <Input required value={form.adminName} onChange={(e) => set('adminName')(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Administrator email (login)</Label>
                <Input required type="email" value={form.adminEmail} onChange={(e) => set('adminEmail')(e.target.value)} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Password (min 8 characters)</Label>
                <Input required type="password" minLength={8} value={form.password} onChange={(e) => set('password')(e.target.value)} />
              </div>
              <Button type="submit" size="lg" className="sm:col-span-2" disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Submit registration
              </Button>
            </form>
            <p className="mt-4 text-center text-sm text-slate-500">
              Already have an account?{' '}
              <Link href="/login" className="text-blue-600 hover:underline font-medium">Sign in</Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
