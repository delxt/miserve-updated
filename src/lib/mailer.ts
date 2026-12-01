import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * Outgoing email (SMTP). Off unless SMTP_HOST, SMTP_USER and SMTP_PASS are set — for a
 * Google account use smtp.gmail.com, port 465, and an app password.
 */
let transport: Transporter | null | undefined;

export function mailConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransport() {
  if (transport !== undefined) return transport;
  if (!mailConfigured()) return (transport = null);
  const port = Number(process.env.SMTP_PORT || 465);
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transport;
}

export async function sendMail(msg: { to?: string[]; bcc?: string[]; subject: string; text: string; html: string }) {
  const t = getTransport();
  if (!t) return false;
  const from = process.env.MAIL_FROM || `MIServe <${process.env.SMTP_USER}>`;
  try {
    await t.sendMail({ from, ...msg, to: msg.to?.length ? msg.to : from });
    return true;
  } catch (e) {
    console.error("[mail] send failed:", (e as Error).message);
    return false;
  }
}

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
