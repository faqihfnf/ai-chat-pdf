import { Resend } from "resend";
import { env } from "@/env";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

// Resend only delivers from onboarding@resend.dev to the account owner's
// own address. Set EMAIL_FROM to an address on a verified domain before launch.
const EMAIL_FROM = env.EMAIL_FROM ?? "Pedeef <onboarding@resend.dev>";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export async function sendMagicLinkEmail({ to, url, expiresInMinutes }: { to: string; url: string; expiresInMinutes: number }) {
  if (!resend) {
    // src/env.ts requires RESEND_API_KEY in production, so this only runs in development:
    // print the link so sign-in can be tested without email.
    console.info(`\n[magic-link] sign-in link for ${to}:\n${url}\n`);
    return;
  }

  const safeUrl = escapeHtml(url);
  const { error } = await resend.emails.send({
    from: EMAIL_FROM,
    to,
    subject: "Your sign-in link for Pedeef",
    text: `Sign in to Pedeef by opening this link:\n\n${url}\n\nThe link expires in ${expiresInMinutes} minutes. If you did not request it, you can ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0f172a">
        <p>Click the button below to sign in to <strong>Pedeef</strong>.</p>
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
