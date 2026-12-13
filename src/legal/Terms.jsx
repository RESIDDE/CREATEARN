import { APPROVAL_DAYS } from "../lib/approvals";
import { DEFAULT_FEE, HOLD_DAYS, MIN_FUNDING } from "../lib/payouts";
import { RULES } from "../lib/fraudCheck";
import { naira } from "../lib/format";
import { Fill, LegalPage, Table, jumpTo, makeSection } from "./shared";

/*
 * Createarn Terms of Service. Reachable at /#terms whether or not you're signed in, so it can
 * be linked from sign-up forms and given to TikTok and Meta as the app's terms URL.
 * Company details live in ./shared.jsx.
 */
const LAST_UPDATED = "Dec 13, 2026";

const SECTIONS = [
  ["about", "About these terms"],
  ["accounts", "Accounts and eligibility"],
  ["creators", "For creators"],
  ["checks", "How views are checked"],
  ["pay", "Earnings, holds and withdrawals"],
  ["businesses", "For businesses"],
  ["money", "Payments, fees and refunds"],
  ["content", "Content and rights"],
  ["rules", "What's not allowed"],
  ["platforms", "TikTok and Instagram"],
  ["ending", "Suspension and closing accounts"],
  ["legal", "Liability, disputes and contact"],
];

const Section = makeSection("terms");

export function Terms({ go }) {
  const jump = (id) => jumpTo("terms", id);
  const toPrivacy = (e) => {
    e.preventDefault();
    go("privacy");
    window.scrollTo(0, 0);
  };

  return (
    <LegalPage go={go} prefix="terms" title="Terms of Service" updated={LAST_UPDATED} sections={SECTIONS} other={["privacy", "Privacy Policy"]}>
      <Section
        id="about"
        title="About these terms"
        lead="These terms are the agreement between you and Createarn when you use the platform. By creating an account or using Createarn, you agree to them."
      >
        <p>
          Createarn ("Createarn", "we", "us") is a web platform at <Fill k="domain" label="Createarn domain" /> where
          businesses fund video campaigns and creators earn money for real views on TikTok and Instagram videos that promote
          those businesses. It is operated by <Fill k="company" label="Registered company name" />, RC{" "}
          <Fill k="rc" label="number" />, <Fill k="address" label="registered address" />, Abuja, Nigeria.
        </p>
        <p>
          How we handle your personal data is explained in our{" "}
          <a href="#privacy" onClick={toPrivacy}>
            Privacy Policy
          </a>
          , which is part of these terms.
        </p>
      </Section>

      <Section id="accounts" title="Accounts and eligibility">
        <ul>
          <li>You must be 18 or older and able to enter a binding contract under Nigerian law.</li>
          <li>
            Give true, current details, including your name, phone number and bank account. Bank accounts must be in your own
            name (for a business, in the business's name).
          </li>
          <li>One person, one creator account. Creating extra accounts to earn more from the same campaign is not allowed.</li>
          <li>Keep your log-in secure. You are responsible for what happens on your account.</li>
          <li>If you sign up for a business, you confirm you are allowed to act for it.</li>
        </ul>
      </Section>

      <Section
        id="creators"
        title="For creators"
        lead="You pick gigs, post a video on your own TikTok or Instagram, and submit the link. You're paid for real views, up to your limit on each gig."
      >
        <ul>
          <li>
            Only submit videos posted on <strong>your own connected account</strong>. We check this with TikTok or Instagram.
          </li>
          <li>
            Each video must follow the gig's brief, include the gig's hashtag in the caption, and tag the business where the
            brief asks for it.
          </li>
          <li>Each video can be submitted once, to one gig.</li>
          <li>
            The business decides whether your video follows the brief, within {APPROVAL_DAYS} days. If it doesn't decide in
            time, Createarn decides. If a video is declined, we show you the reason and it isn't paid. If you think the
            decision is unfair, you can ask us to review it, and we may approve the video.
          </li>
          <li>
            Keep the video public and posted while the gig is running and for at least {HOLD_DAYS} days after you submit it.
            Deleting it or making it private during that time can cancel its earnings.
          </li>
          <li>
            Clearly mark the video as a paid promotion, for example with <code>#ad</code> or the platform's own branded-content
            label, as TikTok's and Instagram's rules and Nigerian advertising rules require.
          </li>
          <li>
            You are an independent creator, not an employee or agent of Createarn or of any business. You are responsible for
            your own taxes on what you earn.
          </li>
        </ul>
      </Section>

      <Section
        id="checks"
        title="How views are checked"
        lead="Once a video is approved, its views are checked before it is paid. Bought or fake views are never paid."
      >
        <p>
          Our checker scores each video from 0 to 100 using the video's engagement (likes, comments and shares compared with
          views), sudden spikes in views, and, where the platform provides them, the share of viewers in Nigeria and average
          watch time.
        </p>
        <Table
          head={["Score", "What happens"]}
          rows={[
            [`${RULES.passScore} or more`, "Verified. Earnings go to your wallet on hold."],
            [`${RULES.reviewScore} to ${RULES.passScore - 1}`, "A person at Createarn reviews the video before deciding."],
            [`Below ${RULES.reviewScore}`, "Flagged. Not paid."],
          ]}
        />
        <ul>
          <li>Only views from real people count. Where the platform tells us viewers' country, only viewers in Nigeria are paid.</li>
          <li>
            We may recheck a video at any time during the hold, and cancel earnings if we later find bought or fake views.
          </li>
          <li>
            If you disagree with a result, email <Fill k="supportEmail" label="support email" /> within 14 days and a person
            will review it. We reply within 7 working days, and that decision is final.
          </li>
        </ul>
      </Section>

      <Section id="pay" title="Earnings, holds and withdrawals">
        <ul>
          <li>
            Each gig shows its rate in naira per 1,000 verified views. You earn that rate on your verified views, until{" "}
            <strong>your limit on that gig</strong> or <strong>the gig's money</strong> runs out, whichever comes first. Views
            after that are not paid. Some gigs also limit what one video can earn, and show that limit on the gig.
          </li>
          <li>Createarn doesn't take a fee from creators' earnings. Our fee comes from the business's budget.</li>
          <li>
            Earnings wait in your wallet for {HOLD_DAYS} days, so we can catch fake views. After that you can withdraw them to
            your bank account.
          </li>
          <li>
            Withdrawals are sent through Paystack to the bank account in your profile. If a transfer fails, the money goes back
            to your wallet.
          </li>
          <li>
            Earnings on hold, or earnings from videos later found to use fake views, can be cancelled. If money was already
            paid out for such a video, we may take it from your future earnings.
          </li>
          <li>Wallet balances don't earn interest and aren't a bank deposit.</li>
        </ul>
      </Section>

      <Section
        id="businesses"
        title="For businesses"
        lead="You fund a campaign, set the brief, and pay only for verified views on creators' videos."
      >
        <ul>
          <li>
            Your brief, hashtags, product claims and brand files must be true, legal and yours to use. You are responsible for
            what you ask creators to say about your products.
          </li>
          <li>
            Campaigns must not promote anything illegal in Nigeria or banned by TikTok's or Instagram's advertising rules, such
            as unlicensed gambling, weapons, drugs, adult content or financial schemes promising guaranteed returns.
          </li>
          <li>
            Creators decide how to film their videos within your brief. Videos are already posted when they reach
            you, and you can't ask creators to remove a video that follows the brief.
          </li>
          <li>
            You have {APPROVAL_DAYS} days to approve or decline each video. You may decline one only for a real reason, such as
            not following the brief, and you must give that reason. Nothing is paid from your budget for a video before it is
            approved. If you don't decide in time, or a creator disputes your decision, Createarn may decide for you.
          </li>
          <li>
            You may reuse creators' videos only by sharing or reposting them on the platforms where they were posted, with
            credit. You may use an approved video in your own paid ads only if the creator agreed to it when submitting. Any
            other use needs the creator's own written permission.
          </li>
          <li>We may review, pause or turn down any campaign that breaks these terms.</li>
        </ul>
      </Section>

      <Section id="money" title="Payments, fees and refunds">
        <ul>
          <li>
            You pay into your Createarn wallet or straight into a campaign with Paystack. The minimum to fund a campaign is{" "}
            {naira(MIN_FUNDING)}.
          </li>
          <li>
            Createarn keeps a platform fee from each campaign's budget (currently {DEFAULT_FEE}%). The rest is the money for
            creators, paid out only for verified views. The fee is shown before you pay, and a change to it never applies to
            money you have already paid in.
          </li>
          <li>
            When a campaign ends with money left over, the unspent part, including the fee on it, goes back to your Createarn
            wallet, where you can use it on another campaign.
          </li>
          <li>
            To move wallet money back to your bank, email <Fill k="supportEmail" label="support email" />. We refund unspent
            wallet money within 14 working days, less any Paystack charges.
          </li>
          <li>Money already paid to creators for verified views can't be refunded.</li>
          <li>Prices are in naira and include any taxes we are required to charge.</li>
        </ul>
      </Section>

      <Section id="content" title="Content and rights">
        <ul>
          <li>Creators keep ownership of the videos they make. Businesses keep ownership of their brand names, logos and files.</li>
          <li>
            By submitting a video, you let Createarn show its link, thumbnail, caption and stats to the business running the
            gig, and in our own app, so we can run and report on the campaign.
          </li>
          <li>
            If you agree to ad use when you submit, the business running that gig may use that video, once approved, in its own
            ads. You still own it. Saying no doesn't affect your pay.
          </li>
          <li>
            By uploading brand files, a business lets creators on that campaign use them in their videos for that campaign.
          </li>
          <li>
            Don't post music, images or footage you don't have the right to use. Use the music each platform licenses for
            branded content.
          </li>
          <li>The Createarn name, logo, website and software belong to us.</li>
        </ul>
      </Section>

      <Section id="rules" title="What's not allowed">
        <ul>
          <li>Buying views, likes, comments or followers, or using bots, view farms, engagement groups or paid traffic.</li>
          <li>Submitting someone else's video, or a video from an account you don't own.</li>
          <li>Running more than one creator account, or teaming up to cheat the checker.</li>
          <li>False, misleading or hidden advertising, or videos that break TikTok's or Instagram's rules.</li>
          <li>Hateful, violent, sexual, or illegal content, or content aimed at children.</li>
          <li>Trying to get around our fees by paying creators you met on Createarn outside the platform for the same campaign.</li>
          <li>Hacking, scraping, overloading or reverse-engineering Createarn.</li>
        </ul>
      </Section>

      <Section
        id="platforms"
        title="TikTok and Instagram"
        lead="Createarn is not owned by, endorsed by or a partner of TikTok or Meta."
      >
        <ul>
          <li>
            When you connect an account, you log in on TikTok's or Instagram's own page. We only read the data described in our{" "}
            <a href="#privacy" onClick={toPrivacy}>
              Privacy Policy
            </a>
            , and we never post, comment or message from your account.
          </li>
          <li>
            Your use of TikTok and Instagram is also governed by their own terms. If they remove a video, limit its reach or
            change the data they share with us, we may not be able to count or pay those views.
          </li>
          <li>You can disconnect an account at any time in your profile.</li>
        </ul>
      </Section>

      <Section id="ending" title="Suspension and closing accounts">
        <ul>
          <li>
            We may suspend an account or campaign that breaks these terms, while we investigate. A suspended creator's earnings
            on hold are frozen; a suspended business's live campaigns are paused.
          </li>
          <li>
            If we close an account for fraud, we may cancel earnings linked to it. Otherwise, earnings already verified are
            still paid once the hold ends.
          </li>
          <li>
            You can close your account at any time by emailing <Fill k="supportEmail" label="support email" />. Your available balance is paid out first. See{" "}
            <a href="#privacy" onClick={toPrivacy}>
              Privacy Policy
            </a>{" "}
            for what happens to your data.
          </li>
        </ul>
      </Section>

      <Section id="legal" title="Liability, disputes and contact">
        <h3>No guarantees</h3>
        <p>
          We work to keep Createarn running and the checker accurate, but we don't promise that a campaign will get a certain
          number of views or sales, or that a creator will earn a certain amount. The service is provided "as is".
        </p>
        <h3>Limit of liability</h3>
        <p>
          As far as the law allows, Createarn is not liable for indirect losses such as lost profits, and our total liability
          to you is limited to the fees you paid us (for a business) or the earnings we owe you (for a creator) in the 6 months
          before the claim. Nothing here limits liability that Nigerian law doesn't allow us to limit.
        </p>
        <h3>Changes</h3>
        <p>
          If we change these terms in a way that matters, we will email you and show a notice in the app at least 14 days
          before it takes effect. Using Createarn after that means you accept the new terms.
        </p>
        <h3>Disputes and law</h3>
        <p>
          These terms are governed by the laws of the Federal Republic of Nigeria. If there's a dispute, contact us first and
          we'll try to settle it within 30 days. If we can't, it will be resolved in the courts of the Federal Capital
          Territory, Abuja.
        </p>
        <h3>Contact</h3>
        <address>
          <Fill k="company" label="Registered company name" />
          <br />
          <Fill k="address" label="registered address" />, Abuja, Nigeria
          <br />
          Email: <Fill k="supportEmail" label="support email" />
        </address>
        <p className="mute">
          <a href="#terms-about" onClick={jump("about")}>
            Back to top
          </a>
        </p>
      </Section>
    </LegalPage>
  );
}
