// GET /api/where -> { state } : roughly where this internet connection is, from headers Vercel adds.
// Needs no permission, but mobile networks in Nigeria often look like Lagos wherever the phone is, so
// the app only ever offers it as a guess to confirm. Nothing is saved here.
const REGIONS = {
  AB: "Abia", AD: "Adamawa", AK: "Akwa Ibom", AN: "Anambra", BA: "Bauchi", BY: "Bayelsa", BE: "Benue", BO: "Borno", CR: "Cross River",
  DE: "Delta", EB: "Ebonyi", ED: "Edo", EK: "Ekiti", EN: "Enugu", FC: "FCT Abuja", GO: "Gombe", IM: "Imo", JI: "Jigawa", KD: "Kaduna",
  KN: "Kano", KT: "Katsina", KE: "Kebbi", KO: "Kogi", KW: "Kwara", LA: "Lagos", NA: "Nasarawa", NI: "Niger", OG: "Ogun", ON: "Ondo",
  OS: "Osun", OY: "Oyo", PL: "Plateau", RI: "Rivers", SO: "Sokoto", TA: "Taraba", YO: "Yobe", ZA: "Zamfara",
};

export default function handler(req, res) {
  const state = req.headers["x-vercel-ip-country"] === "NG" ? REGIONS[req.headers["x-vercel-ip-country-region"]] : null;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify({ state: state || null }));
}
