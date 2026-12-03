'use client';

import { useEffect, useState } from 'react';
import {
  Users, Briefcase, BookOpen, CalendarCheck, CheckCircle2, XCircle, Clock,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase, useMySchool } from '@/lib/hooks';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend,
} from 'recharts';
import { getMembership } from '@/lib/supabase';

export default function AdminDashboard() {
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [chart, setChart] = useState<{ name: string; present: number; absent: number }[]>([]);
  const [examChart, setExamChart] = useState<{ subject: string; avg: number }[]>([]);
  const { data: school } = useMySchool();

  useEffect(() => {
    (async () => {
      const membership = await getMembership();
      if (!membership) return;
      const sid = membership.school_id;

      const [{ count: students }, { count: teachers }, { count: classes }, { count: subjects }, todayAtt] =
        await Promise.all([
          supabase.from('students').select('id', { count: 'exact', head: true }).eq('is_active', true),
          supabase.from('teachers').select('id', { count: 'exact', head: true }).eq('is_active', true),
          supabase.from('classes').select('id', { count: 'exact', head: true }),
          supabase.from('subjects').select('id', { count: 'exact', head: true }),
          supabase
            .from('attendance')
            .select('status')
            .eq('attendance_date', new Date().toISOString().slice(0, 10)),
        ]);

      const att = todayAtt.data ?? [];
      setStats({
        students: students ?? 0,
        teachers: teachers ?? 0,
        classes: classes ?? 0,
        subjects: subjects ?? 0,
        marked: att.length,
        present: att.filter((a) => a.status === 'present' || a.status === 'late').length,
        absent: att.filter((a) => a.status === 'absent').length,
      });

      // last 7 school days chart
      const { data: recent } = await supabase
        .from('attendance')
        .select('attendance_date, status')
        .order('attendance_date', { ascending: false })
        .limit(700);
      if (recent) {
        const byDate = new Map<string, { present: number; absent: number }>();
        for (const r of recent) {
          const e = byDate.get(r.attendance_date) ?? { present: 0, absent: 0 };
          if (r.status === 'absent') e.absent += 1; else e.present += 1;
          byDate.set(r.attendance_date, e);
        }
        setChart(
          [...byDate.entries()]
            .slice(0, 7)
            .reverse()
            .map(([d, v]) => ({ name: d.slice(5), ...v }))
        );
      }

      // subject averages from published exams
      const { data: marks } = await supabase
        .from('student_marks')
        .select('marks, is_absent, examinations!inner(name, max_marks, is_published)')
        .eq('examinations.is_published', true);
      if (marks) {
        const byExam = new Map<string, { sum: number; n: number; max: number; name: string }>();
        for (const m of marks as any[]) {
          if (m.is_absent || m.marks === null) continue;
          const key = m.examinations.name;
          const e = byExam.get(key) ?? { sum: 0, n: 0, max: Number(m.examinations.max_marks), name: key };
          e.sum += Number(m.marks);
          e.n += 1;
          byExam.set(key, e);
        }
        setExamChart(
          [...byExam.values()].slice(0, 8).map((e) => ({
            subject: e.name.replace(/^(FA\d|SA\d) - /, ''),
            avg: Math.round((e.sum / e.n / e.max) * 100),
          }))
        );
      }
    })();
  }, []);

  const cards = [
    { label: 'Total students', value: stats?.students, icon: Users },
    { label: 'Total teachers', value: stats?.teachers, icon: Briefcase },
    { label: 'Classes', value: stats?.classes, icon: BookOpen },
    { label: 'Today marked', value: stats?.marked, icon: CalendarCheck },
    { label: 'Present today', value: stats?.present, icon: CheckCircle2 },
    { label: 'Absent today', value: stats?.absent, icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{school?.name ?? 'School'} overview</h1>
        <p className="text-sm text-slate-500 mt-1">
          {school ? `${school.board} board · ${school.city}, ${school.state}` : ''}
        </p>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{c.label}</CardTitle>
              <c.icon className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{c.value ?? '—'}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daily attendance (last 7 school days)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {chart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart}>
                  <XAxis dataKey="name" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="present" fill="#2563eb" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="absent" fill="#ef4444" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">No attendance data yet.</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Exam performance by subject (avg %)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {examChart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={examChart} layout="vertical">
                  <XAxis type="number" domain={[0, 100]} fontSize={12} />
                  <YAxis type="category" dataKey="subject" width={110} fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="avg" fill="#2563eb" radius={[0, 3, 3, 0]} name="Average %" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">No published exam marks yet.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
