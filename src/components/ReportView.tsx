import type { CheckId, CheckResult, Finding, Report } from "@/scanner";
import { CopyButton } from "./CopyButton";

const CHECK_NAMES: Record<CheckId, string> = { keys: "Exposed keys", login: "Open doors", input: "Input and limits" };
const STATUS: Record<CheckResult["status"], string> = { problems: "Needs work", clear: "Nothing found", unknown: "Not checked" };
const LEVEL = { critical: "Fix now", high: "Fix before launch", medium: "Worth fixing" } as const;

function headline(report: Report): { title: string; text: string } {
  const urgent = report.findings.filter((f) => f.severity !== "medium").length;
  const total = report.findings.length;
  const problems = (n: number) => (n === 1 ? "1 problem" : `${n} problems`);
  switch (report.verdict) {
    case "stop":
      return { title: "Not ready to go online yet", text: `Fix ${problems(urgent)} first.${total > urgent ? ` ${total - urgent} more can follow after that.` : ""} Start at the top.` };
    case "fix-soon":
      return { title: "Close, with a few things to fix", text: `We found ${problems(total)}, none of them urgent.` };
    case "partial":
      return { title: "We could only check part of this", text: "We found no problems in the parts we can read, but some checks did not apply to this code." };
    default:
      return { title: "We found no problems", text: "That is a good sign, not a guarantee. We check for common mistakes and can miss others." };
  }
}

function Place({ place, link }: { place: Finding["places"][number]; link?: string }) {
  const where = `${place.file}:${place.line}`;
  return (
    <li>
      <span>{place.label}</span>
      {link ? (
        <a href={link} target="_blank" rel="noreferrer">
          {where}
        </a>
      ) : (
        <code>{where}</code>
      )}
    </li>
  );
}

export function ReportView({ report, name, source }: { report: Report; name: string; source?: { repo: string; branch: string } }) {
  const { title, text } = headline(report);
  const link = (file: string, line: number) =>
    source && `https://github.com/${source.repo}/blob/${[...source.branch.split("/"), ...file.split("/")].map(encodeURIComponent).join("/")}#L${line}`;

  return (
    <article className="report">
      <header className={`verdict ${report.verdict}`}>
        <p className="subject">{name}</p>
        <h1>{title}</h1>
        <p className="lead">{text}</p>
      </header>

      <ul className="checks">
        {report.checks.map((c) => (
          <li key={c.id} className={c.status}>
            <strong>{CHECK_NAMES[c.id]}</strong>
            <span className="state">{STATUS[c.status]}</span>
            <p>{c.note}</p>
          </li>
        ))}
      </ul>

      {report.findings.length > 0 && (
        <section className="findings" aria-label="Problems">
          {report.findings.map((f, i) => (
            <details key={f.id} className={f.severity} open={i === 0}>
              <summary>
                <span className="level">{LEVEL[f.severity]}</span>
                <h2>{f.title}</h2>
              </summary>
              <div className="body">
                <p>{f.what}</p>
                <h3>How to fix it</h3>
                <ol>
                  {f.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                <div className="prompt">
                  <div className="prompt-head">
                    <h3>Paste this into your AI coding tool</h3>
                    <CopyButton text={f.prompt} />
                  </div>
                  <pre tabIndex={0}>{f.prompt}</pre>
                </div>
                <h3>Where we found it</h3>
                <ul className="places">
                  {f.places.slice(0, 50).map((p, n) => (
                    <Place key={n} place={p} link={link(p.file, p.line)} />
                  ))}
                </ul>
                {f.places.length > 50 && <p className="fine">And {f.places.length - 50} more.</p>}
              </div>
            </details>
          ))}
        </section>
      )}

      <p className="fine">
        We read {report.filesRead} {report.filesRead === 1 ? "file" : "files"} as they are now. We don&rsquo;t look at older versions, where a deleted key can still be found. We read code without running it, so a problem here can be a false alarm, and
        we can miss real ones.
      </p>
    </article>
  );
}
