import Link from 'next/link';
import {
  GraduationCap,
  School,
  Users,
  ClipboardCheck,
  FileSpreadsheet,
  BarChart3,
  ShieldCheck,
  FileDown,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const features = [
  {
    icon: School,
    title: 'Multi-school by design',
    text: 'Every school gets its own isolated space — students, staff, exams and settings stay separate, enforced at the database level.',
  },
  {
    icon: ClipboardCheck,
    title: 'Daily attendance',
    text: 'Spreadsheet-style marking for Present, Absent, Late and Half-day with monthly reports and automatic attendance percentages.',
  },
  {
    icon: FileSpreadsheet,
    title: 'FA1–FA4 & SA1–SA2 exams',
    text: 'Six assessments per subject per year with configurable maximum marks, weightages and school-specific grading scales.',
  },
  {
    icon: FileDown,
    title: 'PDF report cards',
    text: 'Weighted, professional report cards with FA/SA breakdown, grades, attendance and remarks — downloadable by admins and parents.',
  },
  {
    icon: BarChart3,
    title: 'Live dashboards',
    text: 'Role-aware dashboards for platform owners, school admins, teachers and parents with charts and instant stats.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure by default',
    text: 'Row-level security ensures a teacher sees only assigned classes and a parent sees only their own children.',
  },
];

const pricing = [
  {
    name: 'Basic',
    price: '₹4,999',
    period: '/year',
    features: ['Up to 300 students', 'Classes 1–10', 'Attendance & exams', 'Email support'],
  },
  {
    name: 'Standard',
    price: '₹9,999',
    period: '/year',
    highlight: true,
    features: ['Up to 1,000 students', 'Everything in Basic', 'Report card PDFs', 'Priority support'],
  },
  {
    name: 'Premium',
    price: '₹19,999',
    period: '/year',
    features: ['Unlimited students', 'Everything in Standard', 'Custom grading rules', 'Dedicated onboarding'],
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-40 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4">
          <Link href="/" className="flex items-center gap-2">
            <GraduationCap className="h-7 w-7 text-blue-600" />
            <span className="text-xl font-bold text-slate-900">SchoolStack</span>
          </Link>
          <nav className="ml-auto flex items-center gap-2">
            <Button variant="ghost" asChild>
              <Link href="/login">Login</Link>
            </Button>
            <Button asChild>
              <Link href="/register-school">Register Your School</Link>
            </Button>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden bg-slate-50 border-b">
        <div className="mx-auto max-w-6xl px-4 py-20 md:py-28 text-center">
          <Badge variant="outline" className="mb-4 border-blue-200 text-blue-700 bg-blue-50">
            For Indian Schools · Classes 1–10
          </Badge>
          <h1 className="mx-auto max-w-3xl text-4xl md:text-6xl font-bold tracking-tight text-slate-900 leading-[1.1]">
            Run your entire school from one calm dashboard
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600 leading-relaxed">
            Admissions, attendance, FA/SA examinations, report cards and parent engagement — for a
            single school or a hundred. Built for CBSE, ICSE and State Board schools.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button size="lg" asChild>
              <Link href="/register-school">
                Register Your School <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/login">Login</Link>
            </Button>
          </div>
        </div>
      </section>

      <section id="features" className="py-20">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold text-slate-900">Everything a school needs</h2>
          <p className="mt-3 text-center text-slate-600 max-w-2xl mx-auto">
            Purpose-built modules that work together, so records stay consistent from admission to report card.
          </p>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <Card key={f.title} className="border-slate-200 hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                  <div className="mb-4 inline-flex rounded-lg bg-blue-50 p-2.5">
                    <f.icon className="h-5 w-5 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-slate-900">{f.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{f.text}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="bg-slate-50 py-20 border-y">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold text-slate-900">Simple annual pricing</h2>
          <p className="mt-3 text-center text-slate-600">Start free for 30 days. No card required.</p>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {pricing.map((p) => (
              <Card
                key={p.name}
                className={
                  p.highlight
                    ? 'border-blue-600 shadow-lg relative'
                    : 'border-slate-200 relative'
                }
              >
                {p.highlight && (
                  <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-600">
                    Most popular
                  </Badge>
                )}
                <CardContent className="pt-6">
                  <h3 className="font-semibold text-slate-900">{p.name}</h3>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="text-3xl font-bold text-slate-900">{p.price}</span>
                    <span className="text-sm text-slate-500">{p.period}</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm text-slate-600">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <ShieldCheck className="h-4 w-4 mt-0.5 text-blue-600 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Button
                    className="mt-6 w-full"
                    variant={p.highlight ? 'default' : 'outline'}
                    asChild
                  >
                    <Link href="/register-school">Get started</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="py-20">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <h2 className="text-3xl font-bold text-slate-900">About SchoolStack</h2>
          <p className="mt-4 text-slate-600 leading-relaxed">
            We believe school software should feel as organised as a good principal&apos;s desk. SchoolStack
            is a focused school management platform for Indian schools — no clutter, no childish graphics,
            just the tools your staff actually use, on any device.
          </p>
        </div>
      </section>

      <section id="contact" className="bg-slate-900 py-16 text-white">
        <div className="mx-auto max-w-6xl px-4 text-center">
          <h2 className="text-2xl font-bold">Talk to us</h2>
          <p className="mt-2 text-slate-300">
            Write to <span className="text-blue-300">hello@schoolstack.in</span> or call +91 98400 00000
          </p>
          <div className="mt-6 flex items-center justify-center gap-2 text-slate-400 text-sm">
            <Users className="h-4 w-4" /> Trusted by schools across India
          </div>
        </div>
      </section>

      <footer className="border-t py-8">
        <div className="mx-auto max-w-6xl px-4 text-center text-sm text-slate-500">
          © {new Date().getFullYear()} SchoolStack. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
