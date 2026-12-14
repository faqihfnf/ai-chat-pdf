import { Resend } from "resend";

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// Resend only delivers from onboarding@resend.dev to the account owner's
// own address. Set EMAIL_FROM to an address on a verified domain before launch.
const EMAIL_FROM = process.env.EMAIL_FROM || "idief <onboarding@resend.dev>";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export async function sendMagicLinkEmail({ to, url, expiresInMinutes }: { to: string; url: string; expiresInMinutes: number }) {
  if (!resend) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("RESEND_API_KEY is not set");
    }
    // Development fallback: print the link so sign-in can be tested without email.
    console.info(`\n[magic-link] sign-in link for ${to}:\n${url}\n`);
    return;
  }

  const safeUrl = escapeHtml(url);
  const { error } = await resend.emails.send({
    from: EMAIL_FROM,
    to,
    subject: "Your sign-in link for idief",
    text: `Sign in to idief by opening this link:\n\n${url}\n\nThe link expires in ${expiresInMinutes} minutes. If you did not request it, you can ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0f172a">
        <p>Click the button below to sign in to <strong>idief</strong>.</p>
        <p>
          <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#f97316;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600">Sign in</a>
        </p>
        <p style="font-size:14px;color:#475569">The link expires in ${expiresInMinutes} minutes. If you did not request it, you can ignore this email.</p>
      </div>
    `,
  });

  if (error) {
    throw new Error(`Failed to send magic link email: ${error.message}`);
  }
}
