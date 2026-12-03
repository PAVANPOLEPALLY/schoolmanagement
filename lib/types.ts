export interface AcademicYear {
  id: string;
  school_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface ClassRow {
  id: string;
  school_id: string;
  name: string;
  grade_level: number;
}

export interface Section {
  id: string;
  school_id: string;
  class_id: string;
  name: string;
}

export interface Subject {
  id: string;
  school_id: string;
  class_id: string;
  name: string;
  code: string | null;
}

export interface Teacher {
  id: string;
  school_id: string;
  user_id: string;
  employee_code: string;
  full_name: string;
  phone: string | null;
  qualification: string | null;
  is_active: boolean;
}

export interface Student {
  id: string;
  school_id: string;
  admission_number: string;
  full_name: string;
  photo_url: string | null;
  date_of_birth: string | null;
  gender: 'male' | 'female' | 'other' | null;
  class_id: string | null;
  section_id: string | null;
  academic_year_id: string | null;
  parent_name: string | null;
  parent_phone: string | null;
  parent_email: string | null;
  address: string | null;
  admission_date: string;
  is_active: boolean;
}

export interface TeacherAssignment {
  id: string;
  school_id: string;
  teacher_id: string;
  class_id: string;
  subject_id: string | null;
  section_id: string | null;
  is_class_teacher: boolean;
}

export interface AttendanceRow {
  id: string;
  school_id: string;
  student_id: string;
  class_id: string;
  section_id: string | null;
  attendance_date: string;
  status: 'present' | 'absent' | 'late' | 'half_day';
  remarks: string | null;
}

export interface Examination {
  id: string;
  school_id: string;
  academic_year_id: string;
  class_id: string;
  subject_id: string;
  term: 'fa1' | 'fa2' | 'fa3' | 'fa4' | 'sa1' | 'sa2';
  name: string;
  exam_type: 'formative' | 'summative';
  max_marks: number;
  weightage: number;
  exam_date: string | null;
  is_published: boolean;
}

export interface StudentMark {
  id: string;
  school_id: string;
  examination_id: string;
  student_id: string;
  marks: number | null;
  is_absent: boolean;
  remarks: string | null;
}

export interface GradingScale {
  id: string;
  school_id: string;
  grade: string;
  min_percent: number;
  max_percent: number;
  description: string | null;
}

export interface Homework {
  id: string;
  school_id: string;
  class_id: string;
  section_id: string | null;
  subject_id: string | null;
  teacher_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  school_id: string;
  title: string;
  body: string | null;
  audience: 'all' | 'teachers' | 'parents';
  created_at: string;
}

export interface NotificationLog {
  id: string;
  school_id: string;
  channel: 'in_app' | 'sms' | 'whatsapp' | 'email';
  recipient: string;
  title: string;
  message: string;
  status: 'queued' | 'sent' | 'failed';
  created_at: string;
}
