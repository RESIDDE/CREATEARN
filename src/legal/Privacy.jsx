import { HOLD_DAYS } from "../lib/payouts";
import { RULES } from "../lib/fraudCheck";

/*
 * Createarn Privacy Policy. Reachable at /#privacy whether or not you're signed in, so it can
 * be linked from sign-up forms and given to TikTok and Meta as the app's privacy policy URL.
 *
 * Fill in the details below before publishing. Anything still null shows on the page
 * as a highlighted [placeholder] so it can't slip through unnoticed.
 */
const LAST_UPDATED = "Dec 7, 2026";
const D = {
  company: null, // registered company name
  rc: null, // CAC RC number
  address: null, // registered address (street and area; "Abuja, Nigeria" is added)
  domain: null, // e.g. createarn.ng
  supportEmail: null,
  privacyEmail: null,
  dpo: null, // data protection officer's name
  hosting: null, // hosting provider
  messaging: null, // email or SMS provider
};

/** A detail from D, or a visible placeholder if it hasn't been filled in. */
function Fill({ k, label }) {
  const v = D[k];
  if (v) return k.endsWith("Email") ? <a href={"mailto:" + v}>{v}</a> : v;
  return <mark className="legal-blank">[{label}]</mark>;
}

const SECTIONS = [
  ["about", "About this policy"],
  ["collect", "Information we collect"],
  ["use", "How we use it"],
  ["social", "TikTok and Instagram data"],
  ["bases", "Legal bases"],
  ["sharing", "Who we share it with"],
  ["keeping", "Transfers, retention and security"],
  ["rights", "Your rights and contact"],
];

function Table({ head, rows }) {
  return (
    <div className="legal-table">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({ id, title, lead, children }) {
  return (
    <section id={"privacy-" + id} aria-labelledby={"privacy-" + id + "-h"}>
      <h2 id={"privacy-" + id + "-h"}>{title}</h2>
      {lead && <p className="legal-lead">{lead}</p>}
      {children}
    </section>
  );
}

export function Privacy({ go }) {
  const jump = (id) => (e) => {
    e.preventDefault();
    document.getElementById("privacy-" + id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <article className="legal">
      <button className="legal-back" onClick={() => go("home")}>
        ← Back to Createarn
      </button>
      <header>
        <h1>Privacy Policy</h1>
        <p className="mute">Last updated {LAST_UPDATED}</p>
      </header>

      <nav className="legal-toc" aria-label="On this page">
        <ol>
          {SECTIONS.map(([id, t]) => (
            <li key={id}>
              <a href={"#privacy-" + id} onClick={jump(id)}>
                {t}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <Section
        id="about"
        title="About this policy"
        lead="Createarn collects only what it needs to run creator campaigns, pay creators and stop fake views, and never sells personal data. This policy explains what we collect, why, who sees it and how to delete it."
      >
        <p>
          Createarn ("Createarn", "we", "us") is a web platform where businesses fund video campaigns and creators earn money
          for verified views on TikTok and Instagram. It is operated by <Fill k="company" label="Registered company name" />,
          RC <Fill k="rc" label="number" />, <Fill k="address" label="registered address" />, Abuja, Nigeria.
        </p>
        <p>
          This policy covers the Createarn website and web app at <Fill k="domain" label="Createarn domain" /> and applies to
          businesses, creators and visitors. We process personal data under the Nigeria Data Protection Act 2023 (NDPA) and
          the rules of the Nigeria Data Protection Commission (NDPC).
        </p>
      </Section>

      <Section
        id="collect"
        title="Information we collect"
        lead="We collect data you give us, data from the social accounts you connect, payment data from Paystack, and basic technical data."
      >
        <Table
          head={["Who", "What we collect", "Where it comes from"]}
          rows={[
            ["Businesses", "Business name, area, contact name, email, phone, campaign briefs and materials, campaign hashtags", "You, when you sign up and create campaigns"],
            ["Businesses", "Payment amount, date, Paystack reference, payment channel (card, transfer, USSD)", "Paystack. We never see or store full card numbers"],
            ["Creators", "Full name, phone, city, email", "You, when you sign up"],
            ["Creators", "Bank name, account number, account name confirmed by Paystack", "You and Paystack, for payouts"],
            ["Creators", "Social handle, profile name and picture, list of recent videos (link, caption, date, length)", "TikTok or Instagram, after you connect and approve"],
            ["Creators", "Video stats: views, likes, comments, shares, average watch time, audience country, view growth over time", "TikTok or Instagram, for videos you submit to a campaign"],
            ["Creators", "Submission history, check scores, earnings, holds and withdrawals", "Created by Createarn as you use it"],
            ["Everyone", "IP address, device and browser type, pages visited, log-in times", "Automatically, through server logs and essential cookies"],
          ]}
        />
        <p>
          We do not collect your social media passwords. You log in on TikTok's or Instagram's own page, and they give us a
          limited access token.
        </p>
        <p>We do not knowingly collect sensitive personal data such as health, religion or political views.</p>
      </Section>

      <Section id="use" title="How we use it" lead="We use your data to run campaigns, check views, pay creators and keep the platform safe.">
        <ul>
          <li>
            <strong>Run your account:</strong> sign-up, log-in, profile, and showing campaigns to creators.
          </li>
          <li>
            <strong>Match videos to campaigns:</strong> checking that a submitted video belongs to your connected account,
            carries the campaign hashtag, and hasn't been submitted before.
          </li>
          <li>
            <strong>Check views (automated):</strong> scoring each video from 0 to 100 on engagement, share of viewers in
            Nigeria, watch time and sudden spikes in views. Videos that score {RULES.passScore} or more are paid,{" "}
            {RULES.reviewScore} to {RULES.passScore - 1} go to a person for review, and below {RULES.reviewScore} are
            flagged and not paid.
          </li>
          <li>
            <strong>Pay and get paid:</strong> taking campaign payments, crediting creator wallets, holding earnings for{" "}
            {HOLD_DAYS} days, and sending withdrawals to the creator's bank.
          </li>
          <li>
            <strong>Show businesses their results:</strong> each creator's display name, handle, submitted videos, views,
            likes, comments, check result and earnings for that business's campaign.
          </li>
          <li>
            <strong>Prevent fraud and abuse:</strong> detecting bought views, fake accounts and repeat cheating, and
            suspending accounts that break our Terms.
          </li>
          <li>
            <strong>Communicate:</strong> receipts, payout notices, account and security messages. Marketing messages only
            if you opt in, with a one-tap unsubscribe.
          </li>
          <li>
            <strong>Meet the law:</strong> tax, accounting and anti-fraud records, and lawful requests from authorities.
          </li>
        </ul>
        <p className="legal-note">
          If you disagree with an automated check result, you can ask for a person to review it by emailing{" "}
          <Fill k="supportEmail" label="support email" />. We reply within 7 working days.
        </p>
      </Section>

      <Section
        id="social"
        title="TikTok and Instagram data"
        lead="We only read data from your connected accounts. We never post, comment, message or change anything on your TikTok or Instagram."
      >
        <Table
          head={["Platform", "Permissions we ask for", "What we use them for"]}
          rows={[
            [
              "TikTok",
              <code key="t">user.info.basic, video.list</code>,
              "Your display name and avatar, the list of your public videos, and each video's views, likes, comments and shares",
            ],
            [
              "Instagram (creator or business accounts)",
              <code key="i">instagram_business_basic, instagram_business_manage_insights</code>,
              "Your username and profile, your recent posts and reels, and insights such as views, reach, engagement and audience country",
            ],
          ]}
        />
        <ul>
          <li>We read stats only for videos you submit to a campaign, and refresh them while the campaign is running.</li>
          <li>Access tokens are stored encrypted on our servers and never shown in the browser.</li>
          <li>
            We don't sell TikTok or Instagram data, use it for advertising, or share it with businesses beyond the campaign
            results listed above.
          </li>
          <li>
            You can disconnect an account any time in Profile. We then stop reading it at once and delete its tokens. Stats
            already used to pay you are kept as payment records (see{" "}
            <a href="#privacy-keeping" onClick={jump("keeping")}>
              Retention
            </a>
            ).
          </li>
          <li>
            You can also remove Createarn's access from TikTok (Settings and privacy → Security → Manage app permissions) or
            Instagram (Settings → Apps and websites).
          </li>
        </ul>
        <p>Your use of TikTok and Instagram is also governed by their own terms and privacy policies.</p>
      </Section>

      <Section id="bases" title="Legal bases" lead="Under the NDPA, we rely on four legal bases.">
        <Table
          head={["Legal basis", "Used for"]}
          rows={[
            ["Contract", "Running your account, campaigns, view checks, wallets and payouts"],
            ["Consent", "Connecting TikTok or Instagram, and marketing messages. You can withdraw consent any time by disconnecting or unsubscribing"],
            ["Legitimate interests", "Fraud and fake-view detection, security, and improving the platform, balanced against your rights"],
            ["Legal obligation", "Tax, accounting and anti-money-laundering records, and lawful requests from authorities"],
          ]}
        />
      </Section>

      <Section
        id="sharing"
        title="Who we share it with"
        lead="We share data only with the people and services needed to run Createarn. We never sell personal data."
      >
        <ul>
          <li>
            <strong>Businesses running a campaign</strong> see, for that campaign only: each creator's display name, social
            handle, submitted video links, video stats, check result and amount earned. They never see a creator's phone,
            email or bank details.
          </li>
          <li>
            <strong>Creators</strong> see a business's name, area, campaign brief, materials, hashtag, pay rate and how much
            is left in the campaign pool.
          </li>
          <li>
            <strong>Paystack</strong> processes campaign payments, confirms bank account names and sends creator
            withdrawals. See{" "}
            <a href="https://paystack.com/privacy" target="_blank" rel="noreferrer">
              Paystack's privacy policy
            </a>
            .
          </li>
          <li>
            <strong>TikTok and Meta (Instagram)</strong> receive the requests needed to log you in and read your account
            data, under their own policies.
          </li>
          <li>
            <strong>Service providers</strong> who host our servers and database, send emails and texts, and store backups.
            They act only on our instructions and under contracts that protect your data. Current providers:{" "}
            <Fill k="hosting" label="hosting provider" />, <Fill k="messaging" label="email or SMS provider" />.
          </li>
          <li>
            <strong>Authorities</strong> such as the NDPC, courts, the police or the tax authority, when the law requires it.
          </li>
          <li>
            <strong>A buyer or investor</strong>, if Createarn is merged, sold or restructured. They must keep this policy's
            promises.
          </li>
        </ul>
      </Section>

      <Section id="keeping" title="Transfers, retention and security">
        <h3>Transfers outside Nigeria</h3>
        <p>
          Some providers, including TikTok, Meta and our hosting provider, may store data outside Nigeria. We only use
          providers whose countries or contracts give the level of protection the NDPA requires.
        </p>
        <h3>How long we keep data</h3>
        <Table
          head={["Data", "Kept for"]}
          rows={[
            ["Account and profile", "While your account is open, then deleted within 30 days of closing it"],
            ["Social access tokens", "Until you disconnect, then deleted at once"],
            ["Stats for unpaid or rejected videos", "12 months, for fraud checks"],
            ["Payment, earnings and withdrawal records", "6 years, for tax and accounting"],
            ["Server logs", "90 days"],
          ]}
        />
        <h3>Security</h3>
        <p>
          Data is encrypted in transit (HTTPS) and at rest, passwords are hashed, and staff access is limited to those who
          need it. If a breach puts your data at risk, we will tell the NDPC within 72 hours and tell you without delay.
        </p>
      </Section>

      <Section
        id="rights"
        title="Your rights and contact"
        lead="You can see, correct, download or delete your data, and we answer every request within 30 days."
      >
        <p>Under the NDPA you have the right to:</p>
        <ul>
          <li>be told how your data is used (this policy)</li>
          <li>get a copy of your data, including in a portable format</li>
          <li>correct wrong or incomplete data</li>
          <li>delete your data, except records we must keep by law</li>
          <li>object to or restrict some uses, and withdraw consent</li>
          <li>ask a person to review an automated check result</li>
          <li>
            complain to the Nigeria Data Protection Commission at{" "}
            <a href="https://ndpc.gov.ng" target="_blank" rel="noreferrer">
              ndpc.gov.ng
            </a>
          </li>
        </ul>
        <h3>Deleting your data</h3>
        <p>
          Go to Profile → Delete account, or email <Fill k="privacyEmail" label="privacy email" /> from your account email
          with the subject "Delete my data". We confirm within 7 days and finish within 30 days. Creators get any available
          balance paid out first; balances still on hold are paid once the hold ends, unless the videos are found to be fake.
        </p>
        <h3>Age</h3>
        <p>
          Createarn is for people aged 18 and over. We don't knowingly collect data from anyone under 18, and we delete it if
          we find any.
        </p>
        <h3>Changes</h3>
        <p>
          If we change this policy in a way that matters, we will email you and show a notice in the app at least 14 days
          before it takes effect.
        </p>
        <h3>Contact</h3>
        <address>
          <Fill k="company" label="Registered company name" />
          <br />
          <Fill k="address" label="registered address" />, Abuja, Nigeria
          <br />
          Email: <Fill k="privacyEmail" label="privacy email" />
          <br />
          Data protection officer: <Fill k="dpo" label="name" />
        </address>
      </Section>
    </article>
  );
}
