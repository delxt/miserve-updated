import {
  AppWindowIcon,
  MailIcon,
  MonitorIcon,
  NetworkIcon,
  PresentationIcon,
  ServerCogIcon,
  UserCogIcon,
} from "lucide-react";
import { initials } from "@/lib/format";

const CARD =
  "rounded-lg bg-card shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]";

export function SectionTitle({ eyebrow, title, sub }: { eyebrow?: string; title: string; sub?: string }) {
  return (
    <div data-reveal className="mx-auto mb-10 max-w-2xl text-center">
      {eyebrow && <p className="text-xs font-bold tracking-widest text-brand-purple-400 uppercase">{eyebrow}</p>}
      <h2 className="mt-2 text-3xl font-extrabold text-foreground sm:text-4xl">{title}</h2>
      {sub && <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">{sub}</p>}
    </div>
  );
}

const SERVICES = [
  {
    icon: MonitorIcon,
    title: "Hardware support",
    text: "Computer repairs, maintenance and troubleshooting so your equipment keeps working.",
  },
  {
    icon: NetworkIcon,
    title: "Network & internet",
    text: "No connection, slow Wi-Fi, LAN cables, network setup and access points.",
  },
  {
    icon: AppWindowIcon,
    title: "Software support",
    text: "Installing and updating programs, and help when an application misbehaves.",
  },
  {
    icon: UserCogIcon,
    title: "Account management",
    text: "School accounts, email setup and password recovery.",
  },
  {
    icon: PresentationIcon,
    title: "IT training",
    text: "Basic IT training and guidance for students, faculty and staff.",
  },
  {
    icon: ServerCogIcon,
    title: "System support",
    text: "Help with school systems, databases and learning platforms.",
  },
];

export function Services() {
  return (
    <section id="services" className="py-20">
      <div className="mx-auto max-w-6xl px-4">
        <SectionTitle eyebrow="What we do" title="Our services" sub="Here's what the MIS office can help you with." />
        <div data-stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s) => (
            <div
              key={s.title}
              className={`${CARD} group flex gap-4 p-6 transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_40px_-14px_rgba(16,24,40,0.22)]`}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-purple-soft text-brand-purple">
                <s.icon className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-base font-semibold text-foreground">{s.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Team({
  members,
}: {
  members: { id: number; name: string; position: string; photoPath: string | null }[];
}) {
  if (!members.length) return null;
  return (
    <section id="team" className="bg-card py-20">
      <div className="mx-auto max-w-6xl px-4">
        <SectionTitle eyebrow="Our team" title="The people behind MIServe" sub="Your requests go straight to them." />
        <div data-stagger className="flex flex-wrap justify-center gap-4">
          {members.map((m) => (
            <div
              key={m.id}
              className={`${CARD} flex w-full flex-col items-center p-6 text-center sm:w-[calc(50%-8px)] lg:w-[calc(33.333%-11px)]`}
            >
              {m.photoPath ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/media/${m.photoPath}`}
                  alt={m.name}
                  className="size-20 rounded-full object-cover ring-4 ring-brand-purple-soft"
                />
              ) : (
                <span
                  aria-hidden
                  className="flex size-20 items-center justify-center rounded-full bg-brand-purple-soft text-xl font-bold text-brand-purple"
                >
                  {initials(m.name)}
                </span>
              )}
              <p className="mt-4 text-base font-bold text-foreground">{m.name}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{m.position}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Assistance({ email }: { email: string }) {
  return (
    <section className="px-4 pb-20">
      <div
        data-reveal
        className="relative mx-auto flex max-w-3xl flex-col items-center gap-3 overflow-hidden rounded-2xl bg-linear-to-br from-brand-purple via-brand-purple-500 to-brand-purple-400 px-6 py-10 text-center text-white"
      >
        <span aria-hidden className="brand-float-a absolute -top-20 -right-16 h-56 w-56 rounded-full bg-white/10" />
        <span className="relative flex size-12 items-center justify-center rounded-full bg-white/15">
          <MailIcon className="size-5" aria-hidden />
        </span>
        <h2 className="relative text-2xl font-extrabold">Need help right away?</h2>
        <p className="relative text-white/90">
          Email the MIS office at{" "}
          <a href={`mailto:${email}`} className="font-semibold underline underline-offset-4">
            {email}
          </a>
          .
        </p>
      </div>
    </section>
  );
}
