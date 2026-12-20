"use client";

import { useEffect, useState } from "react";
import { Mail, RefreshCw, ExternalLink } from "lucide-react";

interface OutboxEmail {
  id: string;
  toEmail: string;
  subject: string;
  textBody: string;
  html: string;
  kind: string;
  providerUsed: string;
  createdAt: string | number;
}

export default function DevMailPreviewBox({
  filterEmail,
}: {
  filterEmail?: string;
}) {
  const [emails, setEmails] = useState<OutboxEmail[]>([]);
  const [previewMode, setPreviewMode] = useState(false);

  const load = async () => {
    const url = filterEmail
      ? `/api/dev/outbox?email=${encodeURIComponent(filterEmail)}`
      : "/api/dev/outbox";
    const res = await fetch(url, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as {
        emails: OutboxEmail[];
        previewMode: boolean;
      };
      setPreviewMode(data.previewMode);
      setEmails(data.emails || []);
    }
  };

  useEffect(() => {
    if(process.env.NODE_ENV !== "development") return;
    let active = true;
    const url = filterEmail
      ? `/api/dev/outbox?email=${encodeURIComponent(filterEmail)}`
      : "/api/dev/outbox";
    fetch(url, { cache: "no-store" }).then(async (res) => {
      if (active && res.ok) {
        const data = (await res.json()) as {
          emails: OutboxEmail[];
          previewMode: boolean;
        };
        if (active) {
          setPreviewMode(data.previewMode);
          setEmails(data.emails || []);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [filterEmail]);

  if (!previewMode || emails.length === 0) return null;

  const extractLinks = (html: string) => {
    const matches = [...html.matchAll(/href="([^"]+)"/g)];
    return matches.map((m) => m[1]);
  };

  return (
    <div className="mt-6 rounded-2xl border border-[#95d5b2]/30 bg-[#0d1711] p-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-[#95d5b2]">
          <Mail className="h-4 w-4" />
          <span>Local Outbox Preview (Zero-SMTP Mode)</span>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#f5efe2]/15 px-2.5 py-1 text-[11px] text-[#f5efe2]/80 hover:bg-[#f5efe2]/10"
        >
          <RefreshCw className="h-3 w-3" />
          Refresh
        </button>
      </div>
      <p className="mt-1 text-[11px] text-[#f5efe2]/60">
        Add free Gmail SMTP or Brevo in <code>.env.local</code> for live external delivery. Meanwhile, click generated verification/reset links directly here:
      </p>
      <div className="mt-3 space-y-2.5">
        {emails.slice(0, 3).map((em) => {
          const links = extractLinks(em.html);
          return (
            <div
              key={em.id}
              className="rounded-xl border border-[#f5efe2]/10 bg-[#060907] p-3"
            >
              <p className="font-semibold text-[#f5efe2]">{em.subject}</p>
              <p className="text-[11px] text-[#f5efe2]/55">To: {em.toEmail}</p>
              {links.map((href, idx) => (
                <a
                  key={idx}
                  href={href}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#95d5b2]/20 px-3 py-1 text-[11px] font-semibold text-[#95d5b2] hover:bg-[#95d5b2]/30"
                >
                  <ExternalLink className="h-3 w-3" />
                  Open Action Link
                </a>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
