"use client";
import { Field, Form } from "./form";
import { send } from "./send";
export function ContactForm() {
  return (
    <Form button="Send message" action={async (v, f) => { await send("/api/contact", v); f.reset(); return "Your message is in. We answer by email."; }}>
      <Field label="Your name" name="name" autoComplete="name" maxLength={100} />
      <Field label="Email" name="email" type="email" autoComplete="email" maxLength={200} />
      <div className="field"><label htmlFor="message">Message</label><textarea id="message" name="message" required rows={6} maxLength={4000} /></div>
      <div className="hidden" aria-hidden="true"><label>Leave this empty<input name="site" tabIndex={-1} autoComplete="off" /></label></div>
    </Form>
  );
}
