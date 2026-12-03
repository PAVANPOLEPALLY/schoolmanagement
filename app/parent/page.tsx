'use client';

import { CalendarCheck, Award, User } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useChildren } from '@/lib/children';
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
