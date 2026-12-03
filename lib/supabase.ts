import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string;

// The Supabase URL/key are injected by the platform at runtime; during a
// static prerender they are absent, so use a placeholder to avoid a hard crash.
export const supabase = createClient(
  url || 'https://placeholder.supabase.co',
  anonKey || 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

export type UserRole = 'super_admin' | 'school_admin' | 'teacher' | 'parent';

export interface Membership {
  id: string;
  user_id: string;
  school_id: string;
  role: UserRole;
  full_name: string;
}

export interface School {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  board: string;
  logo_url: string | null;
  status: 'pending' | 'active' | 'suspended' | 'rejected';
  plan: 'basic' | 'standard' | 'premium';
  rejection_reason: string | null;
  invite_code: string | null;
  principal_name: string | null;
  classes_offered: string | null;
  created_at: string;
}

export async function getMembership(): Promise<Membership | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return null;
  const { data, error } = await supabase
    .from('school_members')
    .select('*')
    .eq('user_id', sessionData.session.user.id)
    .maybeSingle();
  if (error) return null;
  return data;
}

export async function getMySchool(): Promise<School | null> {
  const membership = await getMembership();
  if (!membership) return null;
  const { data } = await supabase.from('schools').select('*').eq('id', membership.school_id).maybeSingle();
  return data;
}

export function homePathForRole(role: UserRole | undefined): string {
  switch (role) {
    case 'super_admin':
      return '/super-admin';
    case 'school_admin':
      return '/admin';
    case 'teacher':
      return '/teacher';
    case 'parent':
      return '/parent';
    default:
      return '/login';
  }
}
