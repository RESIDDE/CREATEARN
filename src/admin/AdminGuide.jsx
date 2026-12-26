import { useEffect, useRef, useState } from "react";
import { useStore } from "../context/StoreContext";
import { FAQ } from "../landing/content";
import { GROUPS, GUIDE, guideText, matchesAll } from "./guide";
import { AdminHead, Search, Tabs, useAdmin } from "./parts";

const TABS = [["all", "All problems"], ...GROUPS, ["faq", "Public FAQ"]];
const count = (k) => (k === "all" ? GUIDE.length : k === "faq" ? FAQ.reduce((n, g) => n + g.items.length, 0) : GUIDE.filter((g) => g.group === k).length);

/** One problem: why it happens, what to do, and something to send them. */
function Problem({ g, go, start }) {
  const { toast } = useStore();
  const { can } = useAdmin();
  const box = useRef(null);
  useEffect(() => {
    if (!start || !box.current) return;
    box.current.open = true;
    box.current.scrollIntoView({ block: "center" });
  }, [start]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(g.say);
      toast("Reply copied.");
    } catch {
      toast("Copy failed. Select the text and copy it.", "err");
    }
  };
  return (
    <details className="ag-item" ref={box}>
      <summary>{g.q}</summary>
      <div className="ag-body">
        <p>{g.why}</p>
        <h3>What to do</h3>
        <ol>
          {g.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        {g.mind && (
          <p className="ag-mind">
            <b>Be careful:</b> {g.mind}
          </p>
        )}
        {g.say && (
          <div className="ag-say">
            <h3>What you can tell them</h3>
            <p>{g.say}</p>
          </div>
        )}
        {(g.say || (g.go && can(g.go[0]))) && (
          <div className="ad-acts">
            {g.go && can(g.go[0]) && (
              <button type="button" className="cd-btn sm" onClick={() => go(g.go[0], g.go[2] || {})}>
                {g.go[1]}
              </button>
            )}
            {g.say && (
              <button type="button" className="cd-btn ghost sm" onClick={copy}>
                Copy reply
              </button>
            )}
          </div>
        )}
      </div>
    </details>
  );
}

/** An answer from the public site: paragraphs, with nested lists as bullet points. */
const faqText = ([q, a]) => [q, ...a.flat()].join(" ");
function Answer({ item: [q, a] }) {
  return (
    <details className="ag-item">
      <summary>{q}</summary>
      <div className="ag-body">
        {a.map((part, i) =>
          Array.isArray(part) ? (
            <ul key={i}>
              {part.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          ) : (
            <p key={i}>{part}</p>
          ),
        )}
      </div>
    </details>
  );
}

/** Problems that come up and how to solve them, then what the public site tells people. Every admin user has it. */
export function AdminGuide({ go, params }) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("all");
  useEffect(() => {
    if (params?.open) {
      setQ("");
      setTab("all");
    }
  }, [params?.open]);
  const problems = GUIDE.filter((g) => (tab === "all" || g.group === tab) && matchesAll(q, guideText(g)));
  // Searching everything looks in the public answers too.
  const faq = tab === "faq" || (tab === "all" && q.trim()) ? FAQ.map((g) => ({ ...g, items: g.items.filter((x) => matchesAll(q, faqText(x))) })).filter((g) => g.items.length) : [];

  return (
    <div className="cd-page ad-page">
      <AdminHead label="Admin · Guide" title="Guide">
        Find a problem, see why it happens, and follow the steps to fix it. The Public FAQ is what creators and businesses read on our website.
      </AdminHead>
      <div className="ad-tools ag-tools">
        <Search value={q} onChange={setQ} placeholder="Search, e.g. withdrawal, fake views, refund" />
        <Tabs label="Kind of problem" value={tab} onChange={setTab} tabs={TABS.map(([k, l]) => [k, l, count(k)])} />
      </div>
      {GROUPS.map(([k, label]) => {
        const list = problems.filter((g) => g.group === k);
        return (
          list.length > 0 && (
            <section className="ag-group" key={k}>
              <h2 className="cd-h2">{label}</h2>
              {list.map((g) => (
                <Problem key={g.id} g={g} go={go} start={params?.open === g.id} />
              ))}
            </section>
          )
        );
      })}
      {faq.map((g) => (
        <section className="ag-group" key={g.title}>
          <h2 className="cd-h2">
            {g.title} <small>Public FAQ</small>
          </h2>
          {g.items.map((x) => (
            <Answer key={x[0]} item={x} />
          ))}
        </section>
      ))}
      {!problems.length && !faq.length && <p className="gf-none">Nothing matches that. Try one word, like “refund”, or ask the main admin.</p>}
    </div>
  );
}
