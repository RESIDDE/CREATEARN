export function Reasons({ why }) {
  return (
    <ul className="reasons">
      {why.map(([tone, text], i) => (
        <li className={tone} key={i}>
          {text}
        </li>
      ))}
    </ul>
  );
}
