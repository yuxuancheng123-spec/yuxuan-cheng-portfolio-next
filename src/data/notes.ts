// Note collections shown under /notes: courses (lecture notes) and writing series.
// Each collection's entries live in content/notes/<slug>/*.md; the `lecture` front-matter field sets the order.

export type Course = {
  slug: string;
  /** Short code shown before the title, e.g. "CS 329Z". Leave out for a series. */
  code?: string;
  title: string;
  school: string;
  term: string;
  instructors?: string;
  url?: string;
  description: string;
  /** One line for the home page. */
  blurb: string;
  /** Language of the entries, set on the article element. */
  lang?: string;
  /** How entries are named: "lecture" (English) or "chapter" (Chinese, 第 N 章). */
  unit?: "lecture" | "chapter";
};

export const courses: Course[] = [
  {
    slug: "cs329z",
    code: "CS 329Z",
    title: "Engineering AI Agents",
    school: "Stanford University",
    term: "2026",
    instructors: "Diyi Yang, Michael Ryan, John Yang",
    url: "https://cs329z.stanford.edu/",
    description:
      "Lecture-by-lecture notes on engineering agentic systems — from LLM pipelines to compound AI systems to autonomous agents — with an eye on evaluation, reliability, and safety.",
    blurb: "Lecture-by-lecture study notes on building agentic systems.",
  },
  {
    slug: "crises",
    title: "经济危机与股市暴跌",
    school: "Writing series · 中文",
    term: "2026–",
    description:
      "一个中文专题，按时间讲清 20、21 世纪经济危机和股市暴跌的背景、过程与原因，以及市场为什么一次次走了出来。每章配数据图表和资料来源。",
    blurb:
      "A Chinese-language series on 20th- and 21st-century crashes: what happened, why, and how markets recovered.",
    lang: "zh-CN",
    unit: "chapter",
  },
];

export function getCourse(slug: string) {
  return courses.find((course) => course.slug === slug);
}

/** "CS 329Z: Engineering AI Agents", or just the title for a series. */
export function courseName(course: Course) {
  return course.code ? `${course.code}: ${course.title}` : course.title;
}

/** Label for one entry, e.g. "Lecture 3" or "第 3 章". */
export function entryLabel(course: Course, n: number | undefined) {
  if (n === undefined) return course.unit === "chapter" ? "专题" : "Note";
  return course.unit === "chapter" ? `第 ${n} 章` : `Lecture ${n}`;
}

/** Count line, e.g. "3 lectures" or "2 chapters". */
export function entryCount(course: Course, count: number) {
  const noun = course.unit === "chapter" ? "chapter" : "lecture";
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
