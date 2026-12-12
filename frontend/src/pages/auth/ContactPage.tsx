import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import logo from '/spectropy_logo.png';

const contactEmail = 'contact@spectropy.com';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const subject = encodeURIComponent(`Website enquiry from ${name.trim()}`);
    const body = encodeURIComponent(
      `Name: ${name.trim()}\nEmail: ${email.trim()}\nPhone: ${phone.trim() || 'Not provided'}\n\nMessage:\n${message.trim()}`,
    );
    window.location.href = `mailto:${contactEmail}?subject=${subject}&body=${body}`;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link to="/" aria-label="Spectropy home">
            <img src={logo} alt="Spectropy" className="h-12 w-auto object-contain" />
          </Link>
          <Link to="/" className="text-sm font-semibold text-[#0b2b5d] hover:underline">Back to home</Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 md:py-20 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-cyan-700">Contact Spectropy</p>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight text-[#0b2b5d] sm:text-5xl">Let’s talk about your school’s goals.</h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-600">
            Tell us what you’re looking for and our team can help you explore the right programmes and support.
          </p>
          <div className="mt-8 rounded-2xl border border-blue-100 bg-blue-50 p-5 text-sm leading-6 text-slate-700">
            <p className="font-semibold text-[#0b2b5d]">Prefer to contact us directly?</p>
            <a href={`mailto:${contactEmail}`} className="mt-2 block text-blue-700 underline">{contactEmail}</a>
            <a href="tel:+919014341237" className="mt-1 block text-blue-700 underline">+91 90143 41237</a>
          </div>
        </div>

        <section aria-labelledby="contact-form-heading" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-9">
          <h2 id="contact-form-heading" className="text-2xl font-bold text-[#0b2b5d]">Send an enquiry</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            For now, this form opens your email app with your message filled in. You’ll need to send the email there. Enquiries are not yet saved in the LMS dashboard.
          </p>
          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700">
                Name <span aria-hidden="true">*</span>
                <input name="name" type="text" autoComplete="name" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Email <span aria-hidden="true">*</span>
                <input name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
              </label>
            </div>
            <label className="block text-sm font-semibold text-slate-700">
              Phone <span className="font-normal text-slate-500">(optional)</span>
              <input name="phone" type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">
              Message <span aria-hidden="true">*</span>
              <textarea name="message" required rows={6} maxLength={3000} value={message} onChange={(event) => setMessage(event.target.value)} className="mt-2 w-full resize-y rounded-xl border border-slate-300 px-4 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" />
            </label>
            <button type="submit" className="w-full rounded-xl bg-[#0b2b5d] px-6 py-3.5 font-bold text-white transition-colors hover:bg-[#071b3b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">
              Continue to email app
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
