import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { TERM_LABELS, TERMS } from '@/lib/grade-utils';
import type { ReportCardData } from '@/lib/report';

export function generateReportCardPdf(r: ReportCardData) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(r.school.name, pageWidth / 2, 18, { align: 'center' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(
    [r.school.address, r.school.city].filter(Boolean).join(', ') || '',
    pageWidth / 2,
    24,
    { align: 'center' }
  );
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('STUDENT REPORT CARD', pageWidth / 2, 33, { align: 'center' });

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  const infoRows = [
    ['Student Name', r.student.full_name, 'Academic Year', r.academicYear],
    ['Admission No.', r.student.admission_number, 'Class / Section', `${r.className} / ${r.sectionName}`],
    ['Board', r.school.board, 'Attendance', r.attendancePercent !== null ? `${r.attendancePercent.toFixed(1)}%` : '—'],
  ];
  infoRows.forEach((row, i) => {
    const y = 42 + i * 6;
    doc.setFont('helvetica', 'bold');
    doc.text(row[0], 16, y);
    doc.setFont('helvetica', 'normal');
    doc.text(row[1], 52, y);
    doc.setFont('helvetica', 'bold');
    doc.text(row[2], 110, y);
    doc.setFont('helvetica', 'normal');
    doc.text(row[3], 148, y);
  });

  const head = [['Subject', ...TERMS.map((t) => TERM_LABELS[t]), 'Weighted %', 'Grade']];
  const body = r.subjects.map((s) => [
    s.subjectName,
    ...TERMS.map((t) => {
      const cell = s.termMarks[t];
      if (!cell) return '—';
      if (cell.absent) return 'AB';
      return cell.marks !== null ? `${cell.marks}/${cell.max}` : '—';
    }),
    s.weightedPercent !== null ? s.weightedPercent.toFixed(1) : '—',
    s.grade ?? '—',
  ]);

  autoTable(doc, {
    head,
    body,
    startY: 63,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 1.6 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 42, fontStyle: 'bold' } },
  });

  const endY = (doc as any).lastAutoTable.finalY + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `Overall: ${r.overallPercent !== null ? `${r.overallPercent.toFixed(1)}%` : '—'}   Grade: ${r.overallGrade ?? '—'}`,
    16,
    endY
  );

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const signY = endY + 22;
  doc.text('Class Teacher', 22, signY);
  doc.text('Principal', pageWidth - 55, signY);
  if (r.school.principal_name) {
    doc.text(r.school.principal_name, pageWidth - 55, signY - 4);
  }
  doc.line(16, signY - 1, 60, signY - 1);
  doc.line(pageWidth - 68, signY - 1, pageWidth - 16, signY - 1);

  doc.save(`Report-Card-${r.student.admission_number}.pdf`);
}
