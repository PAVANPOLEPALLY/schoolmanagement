import { supabase } from '@/lib/supabase';
import { gradeForPercent, TERM_LABELS, TERMS, type Term } from '@/lib/grade-utils';
import type { GradingScale } from '@/lib/types';

export interface SubjectReport {
  subjectName: string;
  termMarks: Record<Term, { marks: number | null; max: number; absent: boolean } | null>;
  weightedPercent: number | null;
  grade: string | null;
}

export interface ReportCardData {
  student: {
    id: string;
    full_name: string;
    admission_number: string;
    parent_name: string | null;
  };
  school: { name: string; address: string | null; city: string | null; board: string; principal_name: string | null };
  className: string;
  sectionName: string;
  academicYear: string;
  subjects: SubjectReport[];
  overallPercent: number | null;
  overallGrade: string | null;
  attendancePercent: number | null;
}

export async function fetchReportCard(studentId: string): Promise<ReportCardData | null> {
  const { data: student } = await supabase
    .from('students')
    .select('id, full_name, admission_number, parent_name, class_id, section_id, academic_year_id, school_id')
    .eq('id', studentId)
    .maybeSingle();
  if (!student) return null;

  const [{ data: school }, { data: classRow }, { data: sectionRow }, { data: yearRow }, { data: subjects }, { data: scales }] =
    await Promise.all([
      supabase.from('schools').select('name, address, city, board, principal_name').eq('id', student.school_id).maybeSingle(),
      student.class_id ? supabase.from('classes').select('name').eq('id', student.class_id).maybeSingle() : Promise.resolve({ data: null }),
      student.section_id ? supabase.from('sections').select('name').eq('id', student.section_id).maybeSingle() : Promise.resolve({ data: null }),
      student.academic_year_id ? supabase.from('academic_years').select('name').eq('id', student.academic_year_id).maybeSingle() : Promise.resolve({ data: null }),
      student.class_id ? supabase.from('subjects').select('id, name').eq('class_id', student.class_id) : Promise.resolve({ data: [] }),
      supabase.from('grading_scales').select('*').eq('school_id', student.school_id),
    ]);
  if (!school) return null;

  const { data: marks } = await supabase
    .from('student_marks')
    .select('marks, is_absent, examination_id, examinations!inner(subject_id, term, max_marks, class_id, academic_year_id, is_published)')
    .eq('student_id', studentId)
    .eq('examinations.class_id', student.class_id ?? '');

  const scaleList = (scales ?? []) as GradingScale[];
  const report: SubjectReport[] = [];

  for (const subj of subjects ?? []) {
    const termMarks = {} as SubjectReport['termMarks'];
    let weightedSum = 0;
    let weightTotal = 0;
    for (const term of TERMS) {
      const mark = (marks ?? []).find(
        (m: any) => m.examinations?.subject_id === subj.id && m.examinations?.term === term
      );
      if (mark) {
        const max = Number(mark.examinations.max_marks) || 100;
        termMarks[term] = { marks: mark.marks === null ? null : Number(mark.marks), max, absent: mark.is_absent };
        if (!mark.is_absent && mark.marks !== null) {
          weightedSum += (Number(mark.marks) / max) * Number(mark.examinations.max_marks ? weightOf(mark.examinations) : 0);
          weightTotal += weightOf(mark.examinations);
        }
      } else {
        termMarks[term] = null;
      }
    }
    const weightedPercent = weightTotal > 0 ? (weightedSum / weightTotal) * 100 : null;
    report.push({
      subjectName: subj.name,
      termMarks,
      weightedPercent,
      grade: weightedPercent !== null ? gradeForPercent(weightedPercent, scaleList)?.grade ?? null : null,
    });
  }

  const withPct = report.filter((r) => r.weightedPercent !== null);
  const overallPercent = withPct.length
    ? withPct.reduce((a, r) => a + (r.weightedPercent ?? 0), 0) / withPct.length
    : null;

  const [{ data: att }] = await Promise.all([
    supabase.from('attendance').select('status').eq('student_id', studentId),
  ]);
  let attendancePercent: number | null = null;
  if (att && att.length > 0) {
    const presentish = att.filter((a) => a.status === 'present' || a.status === 'late').length;
    attendancePercent = (presentish / att.length) * 100;
  }

  return {
    student: { id: student.id, full_name: student.full_name, admission_number: student.admission_number, parent_name: student.parent_name },
    school: school as ReportCardData['school'],
    className: classRow?.name ?? '—',
    sectionName: sectionRow?.name ?? '—',
    academicYear: yearRow?.name ?? '—',
    subjects: report,
    overallPercent,
    overallGrade: overallPercent !== null ? gradeForPercent(overallPercent, scaleList)?.grade ?? null : null,
    attendancePercent,
  };
}

function weightOf(examRow: any): number {
  return Number(examRow?.weightage) || 0;
}

export function termHeader(term: Term): string {
  return TERM_LABELS[term];
}
