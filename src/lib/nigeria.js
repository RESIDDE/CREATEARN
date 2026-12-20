/**
 * Nigeria's 36 states and the FCT, each with a rough centre point.
 * Used to turn a device location into a state, on the device: no map service is called,
 * and only the state name is kept.
 */
export const STATES = [
  ["Abia", 5.45, 7.52], ["Adamawa", 9.33, 12.4], ["Akwa Ibom", 5.0, 7.85], ["Anambra", 6.22, 6.94],
  ["Bauchi", 10.31, 9.84], ["Bayelsa", 4.77, 6.07], ["Benue", 7.34, 8.74], ["Borno", 11.88, 13.15],
  ["Cross River", 5.87, 8.6], ["Delta", 5.7, 5.92], ["Ebonyi", 6.26, 8.01], ["Edo", 6.63, 5.93],
  ["Ekiti", 7.72, 5.31], ["Enugu", 6.54, 7.44], ["FCT Abuja", 8.89, 7.18], ["Gombe", 10.36, 11.19],
  ["Imo", 5.57, 7.06], ["Jigawa", 12.23, 9.56], ["Kaduna", 10.38, 7.71], ["Kano", 11.75, 8.52],
  ["Katsina", 12.57, 7.62], ["Kebbi", 11.5, 4.2], ["Kogi", 7.73, 6.69], ["Kwara", 8.97, 4.39],
  ["Lagos", 6.52, 3.58], ["Nasarawa", 8.54, 8.31], ["Niger", 9.93, 5.6], ["Ogun", 7.0, 3.47],
  ["Ondo", 7.1, 5.05], ["Osun", 7.56, 4.52], ["Oyo", 8.16, 3.62], ["Plateau", 9.22, 9.52],
  ["Rivers", 4.84, 6.91], ["Sokoto", 13.06, 5.24], ["Taraba", 7.99, 10.77], ["Yobe", 12.29, 11.44],
  ["Zamfara", 12.12, 6.22],
];
export const STATE_NAMES = STATES.map(([n]) => n);

// Capitals and big towns, so places near a border land in the right state.
const TOWNS = [
  ["Abia", 5.53, 7.49], ["Abia", 5.11, 7.37], ["Adamawa", 9.2, 12.48], ["Adamawa", 10.27, 13.27], ["Akwa Ibom", 5.04, 7.93], ["Akwa Ibom", 4.63, 7.94],
  ["Anambra", 6.21, 7.07], ["Anambra", 6.15, 6.79], ["Anambra", 6.02, 6.92], ["Bauchi", 10.31, 9.84], ["Bauchi", 11.7, 10.2], ["Bayelsa", 4.92, 6.26],
  ["Benue", 7.73, 8.52], ["Benue", 7.18, 8.13], ["Borno", 11.83, 13.15], ["Cross River", 4.95, 8.32], ["Cross River", 6.66, 8.65], ["Cross River", 5.77, 8.47],
  ["Delta", 6.2, 6.73], ["Delta", 5.52, 5.75], ["Delta", 5.55, 5.79], ["Delta", 5.88, 5.68], ["Ebonyi", 6.32, 8.11], ["Edo", 6.34, 5.62], ["Edo", 7.07, 6.27],
  ["Ekiti", 7.62, 5.22], ["Enugu", 6.45, 7.5], ["Enugu", 6.86, 7.4], ["FCT Abuja", 9.06, 7.49], ["FCT Abuja", 8.95, 7.07], ["FCT Abuja", 8.86, 7.26],
  ["Gombe", 10.29, 11.17], ["Imo", 5.48, 7.03], ["Imo", 5.62, 7.35], ["Jigawa", 11.76, 9.34], ["Jigawa", 12.45, 9.72], ["Kaduna", 10.52, 7.44],
  ["Kaduna", 11.07, 7.7], ["Kaduna", 9.6, 8.1], ["Kano", 12.0, 8.52], ["Katsina", 12.99, 7.6], ["Katsina", 11.75, 7.4], ["Kebbi", 12.45, 4.2],
  ["Kogi", 7.8, 6.74], ["Kogi", 7.1, 6.73], ["Kwara", 8.5, 4.55], ["Kwara", 8.13, 4.73], ["Lagos", 6.6, 3.35], ["Lagos", 6.45, 3.6], ["Lagos", 6.43, 3.9],
  ["Lagos", 6.62, 3.5], ["Lagos", 6.58, 3.98], ["Nasarawa", 8.5, 8.52], ["Nasarawa", 8.95, 7.89], ["Niger", 9.61, 6.56], ["Niger", 9.08, 6.02],
  ["Niger", 10.4, 5.47], ["Ogun", 7.15, 3.35], ["Ogun", 6.81, 3.93], ["Ogun", 6.65, 3.25], ["Ogun", 6.9, 3.63], ["Ondo", 7.25, 5.2], ["Ondo", 7.17, 4.83],
  ["Ondo", 6.53, 4.8], ["Osun", 7.77, 4.56], ["Osun", 7.48, 4.56], ["Osun", 7.96, 4.24], ["Oyo", 7.38, 3.94], ["Oyo", 7.85, 3.93], ["Oyo", 8.12, 4.24],
  ["Oyo", 8.66, 3.39], ["Oyo", 7.6, 3.6], ["Plateau", 9.9, 8.86], ["Rivers", 4.82, 7.03], ["Rivers", 4.77, 7.0], ["Rivers", 4.75, 7.2], ["Sokoto", 13.06, 5.24],
  ["Taraba", 8.89, 11.37], ["Taraba", 7.8, 9.78], ["Yobe", 11.75, 11.96], ["Yobe", 12.65, 10.47], ["Zamfara", 12.17, 6.66], ["Zamfara", 12.0, 6.06],
];
const POINTS = [...STATES, ...TOWNS];

/** The state with the nearest centre, capital or big town, or null when the point is outside Nigeria. */
export function stateAt(lat, lng) {
  if (lat < 4 || lat > 14 || lng < 2.6 || lng > 14.8) return null;
  const k = Math.cos((lat * Math.PI) / 180);
  let best = null;
  let bestD = Infinity;
  for (const [name, la, ln] of POINTS) {
    const d = (la - lat) ** 2 + ((ln - lng) * k) ** 2;
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return best;
}

/**
 * Why the device said no, and what to do about it. A website can't get past a block: only the person
 * can lift it.
 */
async function blockedWhy() {
  const p = await navigator.permissions?.query({ name: "geolocation" }).catch(() => null);
  if (p?.state === "prompt") return "Your location wasn't shared. Press “Use my location” again and choose Allow.";
  if (p?.state === "granted") return "Your device isn't letting this browser see your location. Turn on Location for it in your device's settings, then try again.";
  return "Location is blocked for Createarn in this browser. To allow it, press the icon beside the web address, turn on Location, then try again.";
}

/** A guess at the state from the internet connection, or null. Often wrong on mobile data, so always ask. */
export async function guessState() {
  try {
    const r = await fetch("/api/where", { signal: AbortSignal.timeout(5000) });
    const { state } = await r.json();
    return STATE_NAMES.includes(state) ? state : null;
  } catch {
    return null;
  }
}

/** Ask the device where it is, and resolve to a Nigerian state. */
export function detectState() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This browser can't share its location. Choose your state below."));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const s = stateAt(pos.coords.latitude, pos.coords.longitude);
        if (s) resolve(s);
        else reject(new Error("Your location looks like it's outside Nigeria. If you live in Nigeria, choose your state below."));
      },
      async (e) => reject(new Error(e.code === 1 ? await blockedWhy() : "We couldn't get your location. Try again, or choose your state below.")),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  });
}

/** Video lengths a business can ask for. `best` marks the one that usually performs well on both apps. */
export const LENGTHS = [
  { key: "under15", label: "Under 15s", note: "Most people watch to the end and replay, but there's little time to show the product." },
  { key: "15-30", label: "15–30s", best: true, note: "Short enough that most viewers finish it, long enough to show the product and the shop." },
  { key: "30-60", label: "30–60s", note: "Good for demos, recipes and before-and-after. Needs a strong first 3 seconds." },
  { key: "60-90", label: "60–90s", note: "For stories and reviews. Fewer viewers finish, so it has to stay interesting." },
];
export const lengthOf = (k) => LENGTHS.find((l) => l.key === k);

/** Why the recommended length wins, worded for the platforms the campaign uses. */
export function lengthAdvice(platforms = []) {
  const apps = platforms.length === 1 ? (platforms[0] === "Instagram" ? "Instagram Reels" : "TikTok") : "TikTok and Instagram Reels";
  return `${apps} ${platforms.length === 1 ? "pushes" : "push"} videos that people watch to the end, rewatch and share. 15–30 seconds usually gets the highest share of full watches while still leaving time for your product, so it's the safest pick for views.`;
}

/**
 * Whether a gig is open to this creator: the business picks the states, and none picked means
 * everyone in Nigeria. The database checks the same rule when a video is submitted.
 */
export const gigIsFor = (c, creator) => !c.states?.length || c.states.includes(creator?.state);

/** The states a gig is limited to, in a few words: "Lagos, Ogun" or "Lagos, Ogun + 3 more". */
export const statesText = (c) =>
  !c.states?.length ? "" : c.states.length <= 3 ? c.states.join(", ") : `${c.states.slice(0, 2).join(", ")} + ${c.states.length - 2} more`;

/** The places a campaign is shown in, or null for all of Nigeria. */
export const placesOf = (c) => (c.states?.length ? c.states : c.cities?.length ? c.cities : null);
