'use client';

import { useState } from 'react';
import { downloadBlob } from '@/components/tools/download';
import { ToolResultCard } from '@/components/tools/tool-result-card';
import { FormActions, ResultRow, ToolError, ToolField, toolInputClass } from '@/components/tools/tool-ui';
import { CAREER_QUESTIONS, scoreCareerInterests, type CareerResult } from '@/modules/tools/calculations/career';
import { buildTextPdf, type PdfLine } from '@/modules/tools/calculations/pdf';

type ExperienceEntry = { title: string; organisation: string; dates: string; details: string };
type EducationEntry = { qualification: string; institution: string; dates: string };
type CvData = {
  name: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  skills: string;
  experience: ExperienceEntry[];
  education: EducationEntry[];
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) =>
    char === '&' ? '&amp;' : char === '<' ? '&lt;' : char === '>' ? '&gt;' : char === '"' ? '&quot;' : '&#39;',
  );
}

export function CvBuilder() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [summary, setSummary] = useState('');
  const [skills, setSkills] = useState('');
  const [experience, setExperience] = useState<ExperienceEntry[]>([]);
  const [education, setEducation] = useState<EducationEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cv, setCv] = useState<CvData | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError('Enter your name.');
      setCv(null);
      return;
    }
    const exp = experience
      .filter((entry) => Object.values(entry).some((value) => value.trim() !== ''))
      .map((entry) => ({ ...entry, title: entry.title.trim(), organisation: entry.organisation.trim() }));
    if (exp.some((entry) => !entry.title)) {
      setError('Each experience entry needs a job title.');
      setCv(null);
      return;
    }
    const edu = education
      .filter((entry) => Object.values(entry).some((value) => value.trim() !== ''))
      .map((entry) => ({ ...entry, qualification: entry.qualification.trim(), institution: entry.institution.trim() }));
    if (edu.some((entry) => !entry.qualification)) {
      setError('Each education entry needs a qualification.');
      setCv(null);
      return;
    }
    if (!summary.trim() && !skills.trim() && exp.length === 0 && edu.length === 0) {
      setError('Add a summary, experience, education or skills to build your CV.');
      setCv(null);
      return;
    }
    setError(null);
    setCv({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      location: location.trim(),
      summary: summary.trim(),
      skills: skills.trim(),
      experience: exp,
      education: edu,
    });
  }

  function pdfLines(data: CvData): PdfLine[] {
    const lines: PdfLine[] = [{ text: data.name, size: 22, bold: true }];
    const contact = [data.email, data.phone, data.location].filter(Boolean).join(' | ');
    if (contact) lines.push({ text: contact, size: 10, gapAfter: 8 });
    else lines.push({ text: '', gapAfter: 8 });
    if (data.summary) {
      lines.push({ text: 'PROFILE', size: 12, bold: true });
      lines.push({ text: data.summary, gapAfter: 8 });
    }
    if (data.experience.length > 0) {
      lines.push({ text: 'EXPERIENCE', size: 12, bold: true });
      for (const entry of data.experience) {
        lines.push({ text: entry.title, bold: true });
        const meta = [entry.organisation, entry.dates].filter(Boolean).join(' — ');
        if (meta) lines.push({ text: meta });
        if (entry.details.trim()) lines.push({ text: entry.details.trim(), gapAfter: 4 });
        else lines.push({ text: '', gapAfter: 4 });
      }
      lines.push({ text: '', gapAfter: 4 });
    }
    if (data.education.length > 0) {
      lines.push({ text: 'EDUCATION', size: 12, bold: true });
      for (const entry of data.education) {
        lines.push({ text: entry.qualification, bold: true });
        const meta = [entry.institution, entry.dates].filter(Boolean).join(' — ');
        if (meta) lines.push({ text: meta });
        lines.push({ text: '', gapAfter: 4 });
      }
    }
    if (data.skills) {
      lines.push({ text: 'SKILLS', size: 12, bold: true });
      lines.push({ text: data.skills });
    }
    return lines;
  }

  function downloadPdf() {
    if (!cv) return;
    downloadBlob(buildTextPdf(pdfLines(cv)), 'cv.pdf', 'application/pdf');
  }

  function printCv() {
    if (!cv) return;
    const win = window.open('', '_blank');
    if (!win) return;
    win.opener = null;
    const sections: string[] = [];
    if (cv.summary) sections.push(`<h2>Profile</h2><p>${escapeHtml(cv.summary).replace(/\n/g, '<br>')}</p>`);
    if (cv.experience.length > 0) {
      sections.push(
        `<h2>Experience</h2>${cv.experience
          .map(
            (entry) =>
              `<p><strong>${escapeHtml(entry.title)}</strong><br>${escapeHtml(
                [entry.organisation, entry.dates].filter(Boolean).join(' — '),
              )}${entry.details.trim() ? `<br>${escapeHtml(entry.details).replace(/\n/g, '<br>')}` : ''}</p>`,
          )
          .join('')}`,
      );
    }
    if (cv.education.length > 0) {
      sections.push(
        `<h2>Education</h2>${cv.education
          .map(
            (entry) =>
              `<p><strong>${escapeHtml(entry.qualification)}</strong><br>${escapeHtml(
                [entry.institution, entry.dates].filter(Boolean).join(' — '),
              )}</p>`,
          )
          .join('')}`,
      );
    }
    if (cv.skills) sections.push(`<h2>Skills</h2><p>${escapeHtml(cv.skills).replace(/\n/g, '<br>')}</p>`);
    const contact = [cv.email, cv.phone, cv.location].filter(Boolean).map(escapeHtml).join(' | ');
    win.document.write(
      `<!doctype html><html><head><title>${escapeHtml(cv.name)} — CV</title>` +
        '<style>body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:40px;line-height:1.45}' +
        'h1{margin:0 0 4px;font-size:26px}h2{font-size:13px;text-transform:uppercase;letter-spacing:0.06em;' +
        'border-bottom:1px solid #999;margin:18px 0 6px;padding-bottom:2px}p{margin:4px 0}</style></head><body>' +
        `<h1>${escapeHtml(cv.name)}</h1><p>${contact}</p>${sections.join('')}</body></html>`,
    );
    win.document.close();
    win.focus();
    win.print();
  }

  function reset() {
    setName('');
    setEmail('');
    setPhone('');
    setLocation('');
    setSummary('');
    setSkills('');
    setExperience([]);
    setEducation([]);
    setError(null);
    setCv(null);
  }

  const updateExperience = (index: number, field: keyof ExperienceEntry, value: string) =>
    setExperience((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  const updateEducation = (index: number, field: keyof EducationEntry, value: string) =>
    setEducation((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));

  return (
    <div className="space-y-5">
      <p role="note" className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
        Download or print your CV before you leave this page. Nothing is saved on SkillNation and there is no
        account.
      </p>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-3 min-[480px]:grid-cols-2">
          <ToolField label="Full name">
            <input value={name} onChange={(e) => setName(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Email">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Phone">
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={toolInputClass} />
          </ToolField>
          <ToolField label="Location">
            <input value={location} onChange={(e) => setLocation(e.target.value)} className={toolInputClass} />
          </ToolField>
        </div>
        <ToolField label="Summary">
          <textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} className={toolInputClass} />
        </ToolField>

        <fieldset className="space-y-3">
          <legend className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Experience</legend>
          {experience.map((entry, index) => (
            <div key={index} className="space-y-3 rounded-2xl border border-white/10 p-3">
              <div className="grid gap-3 min-[480px]:grid-cols-3">
                <ToolField label="Job title">
                  <input value={entry.title} onChange={(e) => updateExperience(index, 'title', e.target.value)} className={toolInputClass} />
                </ToolField>
                <ToolField label="Organisation">
                  <input value={entry.organisation} onChange={(e) => updateExperience(index, 'organisation', e.target.value)} className={toolInputClass} />
                </ToolField>
                <ToolField label="Dates">
                  <input value={entry.dates} onChange={(e) => updateExperience(index, 'dates', e.target.value)} placeholder="2023 – Present" className={toolInputClass} />
                </ToolField>
              </div>
              <ToolField label="Details">
                <textarea rows={2} value={entry.details} onChange={(e) => updateExperience(index, 'details', e.target.value)} className={toolInputClass} />
              </ToolField>
              <button type="button" onClick={() => setExperience((rows) => rows.filter((_, i) => i !== index))} className="text-xs font-semibold text-ink-muted hover:text-ink-primary">
                Remove experience
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setExperience((rows) => [...rows, { title: '', organisation: '', dates: '', details: '' }])}
            className="text-xs font-semibold text-violet-accent hover:underline"
          >
            + Add experience
          </button>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Education</legend>
          {education.map((entry, index) => (
            <div key={index} className="grid gap-3 rounded-2xl border border-white/10 p-3 min-[480px]:grid-cols-3">
              <ToolField label="Qualification">
                <input value={entry.qualification} onChange={(e) => updateEducation(index, 'qualification', e.target.value)} className={toolInputClass} />
              </ToolField>
              <ToolField label="Institution">
                <input value={entry.institution} onChange={(e) => updateEducation(index, 'institution', e.target.value)} className={toolInputClass} />
              </ToolField>
              <ToolField label="Dates">
                <input value={entry.dates} onChange={(e) => updateEducation(index, 'dates', e.target.value)} className={toolInputClass} />
              </ToolField>
              <button type="button" onClick={() => setEducation((rows) => rows.filter((_, i) => i !== index))} className="text-left text-xs font-semibold text-ink-muted hover:text-ink-primary min-[480px]:col-span-3">
                Remove education
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setEducation((rows) => [...rows, { qualification: '', institution: '', dates: '' }])}
            className="text-xs font-semibold text-violet-accent hover:underline"
          >
            + Add education
          </button>
        </fieldset>

        <ToolField label="Skills" hint="For example: project planning, Excel, customer service.">
          <textarea rows={2} value={skills} onChange={(e) => setSkills(e.target.value)} className={toolInputClass} />
        </ToolField>
        <ToolError message={error} />
        <FormActions onReset={reset} submitLabel="Build CV" />
      </form>

      {cv && (
        <ToolResultCard title="Your CV" copyText={pdfLines(cv).map((line) => line.text).filter(Boolean).join('\n')}>
          <div className="space-y-3 text-sm">
            <p className="text-lg font-extrabold text-ink-primary">{cv.name}</p>
            <p className="text-ink-secondary">{[cv.email, cv.phone, cv.location].filter(Boolean).join(' · ')}</p>
            {cv.summary && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Profile</h3>
                <p className="mt-1 whitespace-pre-line text-ink-primary">{cv.summary}</p>
              </div>
            )}
            {cv.experience.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Experience</h3>
                {cv.experience.map((entry, index) => (
                  <div key={index} className="mt-1">
                    <p className="font-semibold text-ink-primary">{entry.title}</p>
                    <p className="text-ink-secondary">{[entry.organisation, entry.dates].filter(Boolean).join(' — ')}</p>
                    {entry.details && <p className="mt-1 whitespace-pre-line text-ink-primary">{entry.details}</p>}
                  </div>
                ))}
              </div>
            )}
            {cv.education.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Education</h3>
                {cv.education.map((entry, index) => (
                  <div key={index} className="mt-1">
                    <p className="font-semibold text-ink-primary">{entry.qualification}</p>
                    <p className="text-ink-secondary">{[entry.institution, entry.dates].filter(Boolean).join(' — ')}</p>
                  </div>
                ))}
              </div>
            )}
            {cv.skills && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-ink-secondary">Skills</h3>
                <p className="mt-1 whitespace-pre-line text-ink-primary">{cv.skills}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-3 pt-2">
              <button type="button" onClick={downloadPdf} className="btn-primary !px-4 !py-2 text-sm">
                Download PDF
              </button>
              <button type="button" onClick={printCv} className="btn-ghost !px-4 !py-2 text-sm">
                Print
              </button>
            </div>
          </div>
        </ToolResultCard>
      )}
    </div>
  );
}

export function CareerInterestAssessment() {
  const [answers, setAnswers] = useState<(0 | 1 | null)[]>(() =>
    CAREER_QUESTIONS.map(() => null),
  );
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CareerResult | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const outcome = scoreCareerInterests(answers);
    if (!outcome.ok) {
      setError('Answer all 9 either-or choices (18 activities) before you see your result.');
      setResult(null);
      return;
    }
    setError(null);
    setResult(outcome.value);
  }

  function reset() {
    setAnswers(CAREER_QUESTIONS.map(() => null));
    setError(null);
    setResult(null);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        {CAREER_QUESTIONS.map((question, index) => (
          <fieldset key={question.id} className="rounded-2xl border border-white/10 p-4">
            <legend className="px-1 text-xs font-bold uppercase tracking-wide text-ink-secondary">
              Choice {index + 1} of {CAREER_QUESTIONS.length}
            </legend>
            <div className="mt-2 grid gap-2 min-[480px]:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-white/10 p-3 text-sm">
                <input
                  type="radio"
                  name={`career-${question.id}`}
                  className="mt-1"
                  checked={answers[index] === 0}
                  onChange={() =>
                    setAnswers((rows) => rows.map((value, i) => (i === index ? 0 : value)))
                  }
                />
                <span>{question.a.text}</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-white/10 p-3 text-sm">
                <input
                  type="radio"
                  name={`career-${question.id}`}
                  className="mt-1"
                  checked={answers[index] === 1}
                  onChange={() =>
                    setAnswers((rows) => rows.map((value, i) => (i === index ? 1 : value)))
                  }
                />
                <span>{question.b.text}</span>
              </label>
            </div>
          </fieldset>
        ))}
        <ToolError message={error} />
        <FormActions onReset={reset} submitLabel="See my top three types" />
      </form>

      {result && (
        <ToolResultCard
          title="Your top three interest types"
          copyText={result.top.map((item) => `${item.label}: ${item.score}/3`).join(', ')}
          planningNote
        >
          <ol className="space-y-3">
            {result.top.map((item, index) => (
              <li key={item.key} className="rounded-xl border border-white/10 p-3">
                <p className="font-bold text-ink-primary">
                  {index + 1}. {item.label} <span className="text-ink-muted">({item.score} / 3)</span>
                </p>
                <p className="mt-1 text-ink-secondary">{item.description}</p>
              </li>
            ))}
          </ol>
          <ResultRow label="Realistic" value={result.scores.realistic} />
          <ResultRow label="Investigative" value={result.scores.investigative} />
          <ResultRow label="Artistic" value={result.scores.artistic} />
          <ResultRow label="Social" value={result.scores.social} />
          <ResultRow label="Enterprising" value={result.scores.enterprising} />
          <ResultRow label="Conventional" value={result.scores.conventional} />
          <p className="mt-3 text-xs text-ink-muted">
            This is guidance only. It is not saved and it does not decide your career.
          </p>
        </ToolResultCard>
      )}
    </div>
  );
}
