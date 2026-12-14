import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import publicApi from '@/lib/publicApi';
import logo from '/spectropy_logo.png';

const contactEmail = 'contact@spectropy.com';
const inputClass = 'mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100';

export default function ContactPage() {
  const [fields, setFields] = useState({ schoolName: '', area: '', personName: '', contact: '', email: '', query: '', website: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');

  function update(name: keyof typeof fields, value: string) {
    setFields((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'sending') return;
    setStatus('sending');
    setError('');
    try {
      await publicApi.post('/contact', Object.fromEntries(
        Object.entries(fields).map(([key, value]) => [key, value.trim()]),
      ));
      setStatus('success');
      setFields({ schoolName: '', area: '', personName: '', contact: '', email: '', query: '', website: '' });
    } catch (submitError) {
      const serverMessage = axios.isAxiosError(submitError) ? submitError.response?.data?.error : undefined;
      setError(typeof serverMessage === 'string' ? serverMessage : 'We could not send your enquiry. Please try again.');
      setStatus('error');
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link to="/" aria-label="Spectropy home"><img src={logo} alt="Spectropy" className="h-12 w-auto object-contain" /></Link>
          <Link to="/" className="text-sm font-semibold text-[#0b2b5d] hover:underline">Back to home</Link>
        </div>
      </header>
      <main className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 md:py-20 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-cyan-700">Contact Spectropy</p>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight text-[#0b2b5d] sm:text-5xl">Let’s talk about your school’s goals.</h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-600">Tell us what you’re looking for and our team can help you explore the right programmes and support.</p>
          <div className="mt-8 rounded-2xl border border-blue-100 bg-blue-50 p-5 text-sm leading-6 text-slate-700">
            <p className="font-semibold text-[#0b2b5d]">Prefer to contact us directly?</p>
            <a href={`mailto:${contactEmail}`} className="mt-2 block text-blue-700 underline">{contactEmail}</a>
            <a href="tel:+919014341237" className="mt-1 block text-blue-700 underline">+91 90143 41237</a>
          </div>
        </div>
        <section aria-labelledby="contact-form-heading" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-9">
          <h2 id="contact-form-heading" className="text-2xl font-bold text-[#0b2b5d]">Send an enquiry</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Share your details and we’ll contact you soon.</p>
          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700">School Name <span aria-hidden="true">*</span>
                <input name="schoolName" type="text" autoComplete="organization" required maxLength={120} value={fields.schoolName} onChange={(event) => update('schoolName', event.target.value)} className={inputClass} />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Area <span className="font-normal text-slate-500">(optional)</span>
                <input name="area" type="text" autoComplete="address-level2" maxLength={120} value={fields.area} onChange={(event) => update('area', event.target.value)} className={inputClass} />
              </label>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700">Person Name <span aria-hidden="true">*</span>
                <input name="personName" type="text" autoComplete="name" required maxLength={120} value={fields.personName} onChange={(event) => update('personName', event.target.value)} className={inputClass} />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Contact <span aria-hidden="true">*</span>
                <input name="contact" type="tel" autoComplete="tel-national" inputMode="numeric" pattern="[6-9][0-9]{9}" title="Enter a 10-digit Indian mobile number" required maxLength={10} value={fields.contact} onChange={(event) => update('contact', event.target.value)} className={inputClass} />
              </label>
            </div>
            <label className="block text-sm font-semibold text-slate-700">Mail <span className="font-normal text-slate-500">(optional)</span>
              <input name="email" type="email" autoComplete="email" maxLength={254} value={fields.email} onChange={(event) => update('email', event.target.value)} className={inputClass} />
            </label>
            <label className="block text-sm font-semibold text-slate-700">Query <span className="font-normal text-slate-500">(optional)</span>
              <textarea name="query" rows={5} maxLength={3000} value={fields.query} onChange={(event) => update('query', event.target.value)} className={`${inputClass} resize-y`} />
            </label>
            <div className="absolute -left-[9999px]" aria-hidden="true">
              <label htmlFor="contact-website">Website</label>
              <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={fields.website} onChange={(event) => update('website', event.target.value)} />
            </div>
            {status === 'success' && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">Your enquiry has been sent. We’ll contact you soon.</p>}
            {status === 'error' && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <button type="submit" disabled={status === 'sending'} className="w-full rounded-xl bg-[#0b2b5d] px-6 py-3.5 font-bold text-white transition-colors hover:bg-[#071b3b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60">
              {status === 'sending' ? 'Sending…' : 'Submit'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
