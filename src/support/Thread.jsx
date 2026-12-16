import "./help.css";

const when = (t) => new Date(t).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** A complaint's messages. `team`: seen from the admin, so the team's own messages are on the right. */
export function Thread({ messages, team = false }) {
  return (
    <ol className="hp-thread">
      {messages.map((m) => (
        <li key={m.id} className={m.fromTeam === team ? "mine" : ""}>
          <small>
            {m.fromTeam ? (m.byName && m.byName !== "Createarn" ? `${m.byName}, Createarn` : "Createarn") + (m.auto ? " (automatic)" : "") : team ? m.byName : "You"} · {when(m.at)}
          </small>
          <p>{m.text}</p>
        </li>
      ))}
    </ol>
  );
}
