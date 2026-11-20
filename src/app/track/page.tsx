import type { Metadata } from "next";
import Link from "next/link";
import { SearchIcon } from "lucide-react";
import { clientIp, rateLimit } from "@/lib/guest";
import { publicTicketSummary, type PublicTicketSummary } from "@/lib/public-content";
import { fmtDateTime } from "@/lib/format";
import { normalizeTicketNumber } from "@/lib/workflow";
import { PublicShell } from "@/components/landing/public-shell";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusSteps } from "./status-steps";
import { UnlockForm } from "./unlock-form";

export const metadata: Metadata = { title: "Track your ticket", robots: { index: false } };

export default async function TrackSearchPage({ searchParams }: PageProps<"/track">) {
  const raw = (await searchParams).no;
  const input = (Array.isArray(raw) ? raw[0] : raw)?.slice(0, 40) ?? "";
  const code = input ? normalizeTicketNumber(input) : null;

  let limited = false;
  let summary: PublicTicketSummary | null = null;
  if (code) {
    limited = !rateLimit(`search:${await clientIp()}`, 30, 10 * 60 * 1000);
    if (!limited) summary = await publicTicketSummary(code);
  }

  return (
    <PublicShell>
      <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-12">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">Track your ticket</h1>
          <p className="mt-2 text-muted-foreground">Enter the ticket number you received when you submitted your request.</p>
        </div>

        <form action="/track" method="get" role="search" className="flex gap-2">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              name="no"
              defaultValue={input}
              required
              inputMode="numeric"
              placeholder="e.g. 03032026-7755"
              className="h-11 bg-white pl-9"
              aria-label="Ticket number"
            />
          </div>
          <Button type="submit" className="h-11 bg-brand-700 px-5 hover:bg-brand-800">
            Search
          </Button>
        </form>

        {input && !code && (
          <Alert variant="destructive">
            <AlertDescription>That doesn&apos;t look like a ticket number. It looks like 03032026-7755.</AlertDescription>
          </Alert>
        )}
        {limited && (
          <Alert variant="destructive">
            <AlertDescription>Too many searches. Please wait a few minutes.</AlertDescription>
          </Alert>
        )}
        {code && !limited && !summary && (
          <Alert>
            <AlertDescription>
              No ticket found with number <strong>{code}</strong>. Check the number and try again.
            </AlertDescription>
          </Alert>
        )}

        {summary && (
          <>
            <Card className="border-brand-100">
              <CardHeader>
                <CardDescription>Ticket No.</CardDescription>
                <CardTitle className="flex flex-wrap items-center gap-3 text-2xl">
                  {summary.code}
                  <StatusBadge status={summary.status} />
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <StatusSteps status={summary.status} assigned={summary.assigned} />
                <dl className="grid grid-cols-[120px_1fr] gap-x-3 gap-y-2 text-sm">
                  <dt className="text-muted-foreground">Type</dt>
                  <dd>{summary.category}</dd>
                  <dt className="text-muted-foreground">Filed</dt>
                  <dd>{fmtDateTime(summary.createdAt)}</dd>
                  <dt className="text-muted-foreground">Last update</dt>
                  <dd>{fmtDateTime(summary.updatedAt)}</dd>
                  {summary.resolvedAt && (
                    <>
                      <dt className="text-muted-foreground">Resolved</dt>
                      <dd>{fmtDateTime(summary.resolvedAt)}</dd>
                    </>
                  )}
                </dl>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">See full details and reply</CardTitle>
                <CardDescription>
                  For your privacy, details are shown only to the requester. Enter the email you used on the request.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <UnlockForm code={summary.code!} />
              </CardContent>
            </Card>
          </>
        )}

        <p className="text-sm text-muted-foreground">
          Don&apos;t have a ticket yet?{" "}
          <Link href="/#request" className="font-medium text-brand-600 underline">
            Submit a request
          </Link>
          .
        </p>
      </div>
    </PublicShell>
  );
}
