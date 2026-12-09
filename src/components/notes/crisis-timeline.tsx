import Link from "next/link";

/** Crises covered or planned in the series, placed on a 1920s–2020s axis. */
const crises = [
  { year: 1929, span: "1929—32", name: "大萧条" },
  { year: 1973, span: "1973—74", name: "石油危机" },
  { year: 1987, span: "1987", name: "黑色星期一" },
  { year: 1997, span: "1997—98", name: "亚洲金融危机" },
  { year: 2000, span: "2000—02", name: "互联网泡沫" },
  { year: 2008, span: "2007—09", name: "全球金融危机" },
  { year: 2020, span: "2020", name: "新冠疫情", slug: "thirty-three-days" },
  { year: 2022, span: "2021—22", name: "通胀与加息", slug: "zero-rate-bill" },
];

const START = 1925;
const END = 2027;
const decades = Array.from({ length: 11 }, (_, i) => 1930 + i * 10);
const pos = (year: number) => `${((year - START) / (END - START)) * 100}%`;

type Props = {
  courseSlug: string;
  /** Published entries: slug → chapter number. */
  chapters: Record<string, number | undefined>;
};

export function CrisisTimeline({ courseSlug, chapters }: Props) {
  return (
    <section aria-labelledby="timeline-heading" className="mt-12" lang="zh-CN">
      <h2 id="timeline-heading" className="font-serif text-base uppercase tracking-wide text-muted">
        Timeline
      </h2>
      <p className="mt-2 text-xs text-subtle sm:hidden">左右滑动查看完整时间轴</p>
      <div className="mt-4 overflow-x-auto pb-2">
        <ol className="relative h-44 min-w-[760px]">
          <li aria-hidden className="absolute inset-x-0 top-[76px] h-px bg-line" />
          {decades.map((d) => (
            <li key={d} aria-hidden className="absolute top-[72px] -translate-x-1/2" style={{ left: pos(d) }}>
              <span className="block h-2 w-px bg-line" />
              <span className="absolute left-1/2 top-[88px] -translate-x-1/2 text-[11px] text-subtle">{d}</span>
            </li>
          ))}
          {crises.map((c, i) => {
            const above = i % 2 === 0;
            const n = c.slug && c.slug in chapters ? chapters[c.slug] : undefined;
            const live = c.slug !== undefined && c.slug in chapters;
            const label = (
              <span
                className={`absolute left-1/2 w-24 -translate-x-1/2 text-center leading-tight ${
                  above ? "bottom-5" : "top-5"
                }`}
              >
                <span className={`block text-[11px] ${live ? "text-accent" : "text-subtle"}`}>
                  {live && n !== undefined ? `第 ${n} 章 · ${c.span}` : c.span}
                </span>
                <span className={`block text-sm ${live ? "text-ink group-hover:text-accent" : "text-subtle"}`}>
                  {c.name}
                </span>
                {!live ? <span className="block text-[11px] text-subtle">即将推出</span> : null}
              </span>
            );
            const dot = (
              <span
                className={`absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                  live ? "bg-accent" : "border border-subtle bg-background"
                }`}
              />
            );
            return (
              <li key={c.year} className="absolute top-[76px] h-0 -translate-x-1/2" style={{ left: pos(c.year) }}>
                {live ? (
                  <Link href={`/notes/${courseSlug}/${c.slug}`} className="group relative block h-0 w-0">
                    {dot}
                    {label}
                  </Link>
                ) : (
                  <span className="relative block h-0 w-0">
                    {dot}
                    {label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
