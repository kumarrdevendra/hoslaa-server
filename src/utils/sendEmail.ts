// src/utils/sendEmail.ts
export async function sendEmail(opts: {
  to: string;
  subject: string;
  template: string;
  variables: Record<string, any>;
}) {
  console.log('Sending email to:', opts.to);
}
