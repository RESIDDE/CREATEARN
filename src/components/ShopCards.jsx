import { compact, naira, rateBoth } from "../lib/format";
import { FACES } from "./faces";
import "./shop.css";

// Illustrative campaigns from different kinds of business. Spend follows the pay rate.
export const SHOP_EXAMPLES = [
  { name: "Mama Put Kitchen", kind: "Restaurant", area: "Garki, Abuja", campaign: "Jollof Friday lunch rush", views: 48200, creators: 9, rate: 300, budget: 60000 },
  { name: "Glow Lab Studio", kind: "Salon", area: "Lekki, Lagos", campaign: "Bridal glam, before and after", views: 31500, creators: 6, rate: 450, budget: 50000 },
  { name: "Ankara House", kind: "Fashion", area: "Wuse 2, Abuja", campaign: "New-season Ankara drop", views: 92000, creators: 14, rate: 1500, budget: 120000 },
  { name: "Gadget Corner", kind: "Phones and gadgets", area: "Ikeja, Lagos", campaign: "Unboxing this week's arrivals", views: 57400, creators: 11, rate: 600, budget: 80000 },
  { name: "Sweet Crumbs", kind: "Bakery", area: "Bodija, Ibadan", campaign: "Birthday cake reveals", views: 21700, creators: 5, rate: 200, budget: 30000 },
  { name: "Redline Autos", kind: "Car dealer", area: "Wuse 2, Abuja", campaign: "2021 Lexus RX 350 walkaround", views: 15800, creators: 4, rate: 1000, budget: 150000 },
].map((e) => ({ ...e, spent: (e.views / 1000) * e.rate }));

const vars = (i) => {
  const fc = FACES[i % FACES.length];
  return { "--a": fc[0], "--b": fc[1], "--c": fc[2], "--delay": `${-i * 1.5}s` };
};

/** Front of a shop card: awning, shop name, and the views its campaign got. */
export function ShopFront(e, i) {
  return (
    <div className="au-shop" style={vars(i)}>
      <span className="dk-art" />
      <span className="dk-sheen" />
      <span className="au-awning" />
      <span className="au-shop-name">
        <span className="au-live">
          Live campaign
        </span>
        <b>{e.name}</b>
        <small className="dk-mono">
          {e.kind} · {e.area}
        </small>
      </span>
      <span className="au-shop-views">
        <span className="dk-big">{compact(e.views)}</span>
        <small className="dk-cap">verified views</small>
      </span>
      <span className="au-shop-meta dk-mono">
        <span>{e.creators} creators</span>
        <span>{naira(e.spent)} spent</span>
      </span>
    </div>
  );
}

/** Back of a shop card: the campaign behind the numbers. */
export function ShopBack(e, i) {
  return (
    <div className="au-shop" style={vars(i)}>
      <span className="dk-blur" />
      <span className="dk-strip" />
      <span className="au-shop-back dk-mono">
        <b>“{e.campaign}”</b>
        <small>{rateBoth(e.rate)} per 1,000 views</small>
        <small>
          Budget {naira(e.budget)} · {Math.round((e.spent / e.budget) * 100)}% used
        </small>
        <small>Only views that passed the checks were paid</small>
      </span>
    </div>
  );
}
