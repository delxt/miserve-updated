import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export type MovementPoint = { start: string; received: number; completed: number };
export type StaffDone = { id: string; name: string; open: number; done: { month: number; year: number; all: number } };

const TZ = "Asia/Manila";

/**
 * Requests received vs completed (resolved or closed), per week for the last 12 weeks
 * and per month for the last 12 months, in Manila time. Empty periods count as 0.
 */
export async function requestMovement(): Promise<{ weeks: MovementPoint[]; months: MovementPoint[] }> {
  const series = async (unit: "week" | "month", count: number) => {
    const step = unit === "week" ? sql`interval '1 week'` : sql`interval '1 month'`;
    const u = sql.raw(`'${unit}'`);
    const rows = await db.execute<{ start: string; received: number; completed: number }>(sql`
      with periods as (
        select generate_series(
          date_trunc(${u}, now() at time zone ${TZ}) - (${count - 1}::int * ${step}),
          date_trunc(${u}, now() at time zone ${TZ}),
          ${step}
        ) as start
      ),
      rec as (
        select date_trunc(${u}, created_at at time zone ${TZ}) as p, count(*)::int as n from tickets group by 1
      ),
      done as (
        select date_trunc(${u}, coalesce(resolved_at, closed_at) at time zone ${TZ}) as p, count(*)::int as n
        from tickets
        where status in ('resolved', 'closed') and coalesce(resolved_at, closed_at) is not null
        group by 1
      )
      select to_char(periods.start, 'YYYY-MM-DD') as start,
             coalesce(rec.n, 0) as received,
             coalesce(done.n, 0) as completed
      from periods
      left join rec on rec.p = periods.start
      left join done on done.p = periods.start
      order by periods.start
    `);
    return rows.rows.map((r) => ({ start: r.start, received: Number(r.received), completed: Number(r.completed) }));
  };
  const [weeks, months] = await Promise.all([series("week", 12), series("month", 12)]);
  return { weeks, months };
}

/** Requests each active MIS staff member completed (resolved or closed), plus what they have open. */
export async function staffCompleted(): Promise<StaffDone[]> {
  const rows = await db.execute<{ id: string; name: string; open: number; month: number; year: number; all: number }>(sql`
    select u.id, u.full_name as name,
      count(t.id) filter (where t.status in ('pending', 'assigned', 'in_progress', 'on_hold'))::int as open,
      count(t.id) filter (where t.status in ('resolved', 'closed')
        and coalesce(t.resolved_at, t.closed_at) at time zone ${TZ} >= date_trunc('month', now() at time zone ${TZ}))::int as month,
      count(t.id) filter (where t.status in ('resolved', 'closed')
        and coalesce(t.resolved_at, t.closed_at) at time zone ${TZ} >= date_trunc('year', now() at time zone ${TZ}))::int as year,
      count(t.id) filter (where t.status in ('resolved', 'closed'))::int as all
    from users u
    left join tickets t on t.assigned_to_id = u.id
    where u.active and u.role in ('technician', 'admin')
    group by u.id
    order by u.full_name
  `);
  return rows.rows.map((r) => ({
    id: r.id,
    name: r.name,
    open: Number(r.open),
    done: { month: Number(r.month), year: Number(r.year), all: Number(r.all) },
  }));
}
