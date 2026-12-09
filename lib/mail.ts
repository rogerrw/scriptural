export type VerificationMessage = {
  to: string;
  from: string;
  subject: string;
  link: string;
};

export const verificationMessages: VerificationMessage[] = [];

export async function sendVerificationEmail(
  message: VerificationMessage,
): Promise<'accepted' | 'rejected'> {
  if (process.env.NODE_ENV !== 'production') {
    verificationMessages.push(message);
    console.log(message.link);
    return 'accepted';
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('verification mail not sent: RESEND_API_KEY is not set');
    return 'rejected';
  }
  // MAIL_FROM overrides the sender until Resend has a verified domain for it.
  const from = process.env.MAIL_FROM || message.from;

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: message.to,
        subject: message.subject,
        text: message.link,
      }),
    });
    if (!response.ok) {
      console.error('verification mail rejected', response.status);
      return 'rejected';
    }
    return 'accepted';
  } catch (error) {
    console.error('verification mail failed', error);
    return 'rejected';
  }
}
