import { resolveMx } from "node:dns/promises";
import { NextResponse } from "next/server";
import {
  extractEmailDomain,
  isDisposableEmail,
  isValidEmailFormat,
} from "@/lib/disposable-emails";

export async function POST(req: Request) {
  let body: { email?: string };
  try {
    body = (await req.json()) as { email?: string };
  } catch {
    return NextResponse.json(
      { ok: false, reason: "Invalid request body." },
      { status: 400 }
    );
  }

  const email = (body.email ?? "").trim().toLowerCase();
  if (!isValidEmailFormat(email)) {
    return NextResponse.json(
      { ok: false, reason: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  if (isDisposableEmail(email)) {
    return NextResponse.json(
      {
        ok: false,
        reason:
          "Temporary or disposable email addresses aren't allowed. Please use a permanent email.",
      },
      { status: 400 }
    );
  }

  const domain = extractEmailDomain(email);
  if (domain) {
    try {
      const mxRecords = await resolveMx(domain);
      if (!mxRecords || mxRecords.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            reason:
              "This email domain can't receive mail. Please check for typos.",
          },
          { status: 400 }
        );
      }
    } catch (err) {
      // Reject clearly non-existent domains; allow transient DNS timeouts
      const code = (err as NodeJS.ErrnoException | undefined)?.code;
      if (code === "ENOTFOUND" || code === "ENODATA") {
        return NextResponse.json(
          {
            ok: false,
            reason:
              "This email domain doesn't appear to exist. Please check for typos.",
          },
          { status: 400 }
        );
      }
    }
  }

  return NextResponse.json({ ok: true });
}
