'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, FileDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { supabase } from '@/lib/supabase';
import { useMySchool } from '@/lib/hooks';
import type { ClassRow, Section, Student } from '@/lib/types';
import { fetchReportCard, type ReportCardData } from '@/lib/report';
import { generateReportCardPdf } from '@/lib/report-pdf';
import { toast } from 'sonner';

export default function ResultsPage() {
  const { membership } = useMySchool();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterSection, setFilterSection] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!membership) return;
    setLoading(true);
    const [{ data: st }, { data: cl }, { data: sec }] = await Promise.all([
      supabase.from('students').select('*').eq('is_active', true).order('full_name'),
      supabase.from('classes').select('*').order('grade_level'),
      supabase.from('sections').select('*').order('name'),
    ]);
    setStudents((st ?? []) as Student[]);
    setClasses((cl ?? []) as ClassRow[]);
    setSections((sec ?? []) as Section[]);
    setLoading(false);
  }, [membership]);

  useEffect(() => { load(); }, [load]);

  const classById = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const sectionById = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);

  const filtered = students.filter((s) => {
    const q = search.toLowerCase();
    return (
      (!q || s.full_name.toLowerCase().includes(q) || s.admission_number.toLowerCase().includes(q)) &&
      (!filterClass || s.class_id === filterClass) &&
      (!filterSection || s.section_id === filterSection)
    );
  });

  const download = async (s: Student) => {
    setBusyId(s.id);
    try {
      const data: ReportCardData | null = await fetchReportCard(s.id);
      if (!data) { toast.error('Could not build the report card.'); return; }
      generateReportCardPdf(data);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-52">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input placeholder="Search student" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
        </div>
        <select className="rounded-md border px-3 py-2 text-sm bg-white" value={filterClass} onChange={(e) => { setFilterClass(e.target.value); setFilterSection(''); }}>
          <option value="">All classes</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="rounded-md border px-3 py-2 text-sm bg-white" value={filterSection} onChange={(e) => setFilterSection(e.target.value)}>
          <option value="">All sections</option>
          {sections.filter((x) => !filterClass || x.class_id === filterClass).map((s) => (
            <option key={s.id} value={s.id}>Section {s.name}</option>
          ))}
        </select>
      </div>

      <div className="rounded-lg border bg-white overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Admission no.</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Section</TableHead>
              <TableHead className="text-right">Report card</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={5} className="text-center py-8 text-slate-500">Loading…</TableCell></TableRow>
            ) : filtered.length ? filtered.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-mono text-xs">{s.admission_number}</TableCell>
                <TableCell className="font-medium">{s.full_name}</TableCell>
                <TableCell>{s.class_id ? classById.get(s.class_id)?.name ?? '—' : '—'}</TableCell>
                <TableCell>{s.section_id ? sectionById.get(s.section_id)?.name ?? '—' : '—'}</TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="outline" onClick={() => download(s)} disabled={busyId === s.id}>
                    <FileDown className="h-3.5 w-3.5 mr-1.5" />
                    {busyId === s.id ? 'Building…' : 'Download PDF'}
                  </Button>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={5} className="text-center py-10 text-slate-500">No students found.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
