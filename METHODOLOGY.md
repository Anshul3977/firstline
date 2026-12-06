# Firstline: a cold-email tool for Indian startups

**Methodology for the Proofr Full-Stack Tech Internship take-home**
Anshul Palarpwar · [LinkedIn](https://www.linkedin.com/in/anshul-palarpwar-1a7315264/) · [GitHub](https://github.com/Anshul3977)

| | |
| --- | --- |
| Live tool | https://firstline-self.vercel.app |
| Source code | https://github.com/Anshul3977/firstline |
| Try it | Open the tool, choose "Try with sample CV", then work through Background, People, Emails and Tracker. No sign-up and no keys. Sending is dry-run only. |

**At a glance**

- 40 Indian startups and 81 founders, curated by hand from public Y Combinator pages.
- The ranking, the drafts and the CV parsing all run on plain rules, with no model and no API key. A model is optional.
- Founder emails are **not verified yet**. The tool generates likely addresses and checks that the company domain can receive mail. That is all it does.
- I used Codex to write most of the code. I set the direction and reviewed the result. Details are in the Tools and AI used section.

---

## Approach

The brief gives one reference tool, Mapped, and asks for the same flow for startups in India. I read it as this problem: a student or fresher who wants a job at a startup knows almost nobody there, and a cold email to a founder only works if it gives a believable reason for writing.

So the tool follows five steps:

1. **Background.** The user uploads a CV as a PDF or pastes the text. The tool lists the facts it read: college, past companies, skills, city and interests. The user can correct them.
2. **People.** A ranked list of founders. Each one shows the reason they match and a link to the source.
3. **Profile.** A founder's college, past companies and company details, with the sources.
4. **Email.** A short draft built from one shared fact. The user edits it, then clicks "Send test". Nothing leaves the app unless I set up SMTP to my own inbox.
5. **Tracker.** A list of who was contacted, a status for each, and follow-up dates.

I went from the minimal brief to a product in three decisions:

- Every match has to show its evidence. If the tool can't say why someone is relevant, it shouldn't rank them high.
- The default path needs nothing paid. That keeps it cheap to run and easy to test.
- I'd rather ship a small working flow than a big database. The brief says the same.

For Mapped, I used its public pages and the brief's own description. I did not use its signed-in screens. I built my own version and didn't copy anything from it. The sample CV is fictional (Mira Deshmukh), so anyone can try the flow without sharing personal data.

## Data sourcing

I built the list by hand, using public pages only.

| | |
| --- | --- |
| Startups | 40 |
| Founders | 81 |
| Where they came from | The [YC India directory](https://www.ycombinator.com/companies/location/india) and each company's own YC profile, plus some company websites and jobs pages |
| Cities | Bengaluru 28, Mumbai 5, New Delhi 3, Hyderabad 2, Gurugram 1, Surat 1 |
| Sectors | AI 12, Fintech 11, SaaS 7, Industrial tech 3, Dev tools 3, and one each in Health tech, Edtech, Proptech and Commerce |
| Founder facts | 55 of 81 founders have a college listed and 41 have a past employer listed |
| Extra links | 13 companies have a public jobs page and 7 have a separately sourced funding round |

**How I chose companies.** I looked for startups where a new graduate could work on backend systems, data, infrastructure or applied ML. Examples are voice infrastructure, API gateways, reconciliation and document processing. I picked companies in several sectors and cities where I could find enough credible detail to match against. The "why work here" line on each company is my own reading of the product. It doesn't promise any particular role.

**How I handled the facts.**

- Every company and every founder has a source link.
- I paraphrased product descriptions.
- If I couldn't find a college, an employer or a funding round, I left the field empty. I didn't guess.
- I did not scrape LinkedIn, and I did not collect any inbox data.

**What's weak.** All 40 companies are YC-backed, and 28 of them are in Bengaluru. I used YC because its profiles are public and comparable. It does mean the list is not a fair picture of Indian startups.

## Email-finding method

The dataset has no email addresses. This is what the tool does today, and what I would do at scale.

**What the tool does now**

1. Take the company's domain from its website.
2. Build up to five likely addresses from the founder's name: `first`, `first.last`, `f.last`, `firstlast` and `flast`.
3. Look up the domain's MX records, which tell us whether it can receive email at all.
4. Show the result next to the addresses, still labelled **Unverified**. A domain with MX can still reject a particular mailbox, so I never show an address as confirmed.

I did not probe any founder's mail server, and I did not send any email.

**What I would do for 1,000 founders**

1. Look for the company's real address format in official sources, such as its contact page, press page or documentation. A source-attributed finder such as Hunter can also help. Use that format to pick one candidate per founder.
2. Run each candidate through a paid verifier. Keep the results in separate groups: valid, catch-all, unknown and invalid.
3. Send only to valid addresses. For the rest, use a public contact route or a warm introduction.
4. Before scaling, test the whole process on 30 to 50 founders whose addresses I already know, so I know the real hit rate. Coverage for Indian founders is unmeasured today.

**What it would cost per 1,000 founders**

These are estimates from the vendors' published prices on 7 December 2026. I have not bought anything or measured any hit rates.

| Option | Cost | Notes |
| --- | --- | --- |
| Pattern guesses + MX lookup | About $0 | This is what the demo does. It only tells me the domain accepts mail. |
| Hunter Starter ([prices](https://help.hunter.io/en/articles/6001212-hunter-all-in-one-outreach-plans)) | $49 for one month, 2,000 credits | One credit per email found, so 1,000 founders use at most 1,000 credits. Paid plans include automatic verification of the leads found. Extra standalone checks cost 0.5 credit each. |
| ZeroBounce validation ([prices](https://www.zerobounce.net/pricing)) | $39 minimum purchase for 2,000 checks | 1,000 checks use about $19.50 of credits. "Unknown" results are not charged. |

If I used both Hunter and ZeroBounce, I'd budget about $90 per 1,000 founders, before my own time. If Hunter finds fewer addresses than hoped, the real cost per usable address goes up.

## Matching and personalisation

**Ranking.** Each founder gets a score from six signals. A signal counts once, and the scores add up.

| Signal | Points | Why |
| --- | --- | --- |
| Shared college | 40 | The strongest natural opening |
| Shared past employer | 30 | A real connection |
| Skill overlap with the company's topics | 15 | Relevant, but weaker |
| Same city | 8 | Easy to match, so it counts for little |
| Shared interest or sector | 5 | |
| Company has a public jobs page | 2 | Pages go stale and may not have a role for a fresher |

I compare exact values after normalising a few names, like "Bangalore" and "Bengaluru". Ties break by company name, then founder name. Each match shows the shared values and a link to the source.

**Keeping emails true.** A draft is a template filled from fields, not free text from a model.

- The email gives **one** reason for writing: the strongest signal. College and employer come before city and jobs page.
- A college or employer line is only written if both the user's profile and the founder's record contain it.
- If there is no shared signal, the draft is a plain introduction with no made-up connection.
- The founder's name, the company, the user's target role and the signature come from their own fields.
- The ask is small: a 15-minute chat, or a reply by email.
- The editor shows the evidence behind the draft. If the user edits the text, their edits stay unless they click regenerate.

Here is a draft the live tool produces for the sample CV:

> Hi Saksham,
>
> I studied at BITS Pilani too, so I thought I'd reach out.
>
> I'm looking for opportunities in backend engineering. If you have 15 minutes sometime, I'd love to hear what your team is working on and what you look for in someone joining. Happy to keep it to email if that's easier.
>
> Thanks,
> Mira Deshmukh

## Tools and AI used

**I used AI coding tools for most of the implementation.** The brief encourages this, and I want to be clear about it.

- **Codex** wrote most of the code and the tests. Codex and an AI assistant also helped draft the README and this write-up. I read and edited them, and I stand behind every claim in them.
- My role was to set the product shape and the scoring rules, choose what the tool should and shouldn't claim, and review the results. After a first working build I had a second Codex pass review the app the way a hiring interviewer would. It found real problems, which were fixed: the profile didn't persist, rankings went stale, drafts didn't regenerate and the MX wording was misleading.
- I will be able to walk through the code and the decisions in a call.

**In the product**

- CV text is read from PDFs with `unpdf` (a serverless build of PDF.js). The user can paste text instead.
- Extraction is rule-based: label parsing plus a list of known colleges, skills and cities.
- Drafts are deterministic templates.
- An optional switch connects Ollama or Groq. The model can suggest skills copied word for word from the CV, or choose between two pre-written drafts. It can't write new text. The app falls back to the template if the model fails or returns something unexpected. The live demo has the model switched off. I tested the Groq path with fictional data only, and I haven't tested Ollama.
- DNS checks use Node's built-in resolver.

## Tech stack and architecture

| Layer | Choice | Why |
| --- | --- | --- |
| App | Next.js (App Router), TypeScript, Tailwind | One codebase for the UI and the API. Easy to deploy. |
| API | Five routes: `parse`, `rank`, `generate`, `mx`, `test-send` | Small, and each one does one thing. |
| Data | One versioned JSON file, `data/startups.json` | 81 founders don't need a database. Every change shows up in git. |
| User state | Browser `localStorage` | No accounts and no database for a prototype. |
| PDF | `unpdf` | Works in a serverless function. |
| Email | `nodemailer`, dry-run by default | Real SMTP only goes to my own test inbox, and it needs a private token. |
| Hosting | Vercel Hobby | Free. |
| Tests | Vitest, 18 tests | They cover extraction, ranking, drafts and the send route. |

**How it fits together.** The browser sends the CV to `parse` and gets back the facts. The user corrects them. `rank` scores every founder against those facts. `generate` builds a draft for one founder. `mx` checks the company's domain. `test-send` logs a dry run. CVs are processed per request and never stored on the server. The profile, drafts and tracker live in the browser.

## Costs

**To run it today: $0.** It runs on Vercel Hobby with no database and no model, so there is nothing else to pay for. An optional local Ollama model uses my own machine.

**At scale** I'd watch these, in roughly this order:

- Function time spent parsing PDFs.
- DNS lookups. Caching MX results by domain would make these nearly free.
- Email finding and verification, which is the real cost. See the table above: roughly $50 to $90 per 1,000 founders.
- A hosted database, once users need to sync across devices. Supabase has a free tier to start with.
- Model calls, only if I turn the optional model on.

## Limitations and trade-offs

**What doesn't work yet**

- **No founder email is verified.** The tool gives guesses plus an MX check. This is the biggest gap, and it's why the tool doesn't claim more.
- Scanned and password-protected PDFs can't be read. The user has to paste the text.
- The college, skill and city lists are fixed, so unusual CV layouts and school aliases can need manual fixes.
- Matching uses exact comparisons. A real overlap with unusual wording can be missed.
- Founder data is incomplete. A founder's bio often leaves out college or past employers, and a company's city may differ from where its founder lives.
- The tracker is manual. It doesn't read an inbox, and reminders only show inside the app.
- User data is tied to one browser. Clearing site data deletes it.
- All 40 companies are YC-backed and 28 are in Bengaluru, so the list is narrow.
- Funding data covers only 7 companies. The costs in this doc are estimates from published prices, not numbers I measured.
- I tested real SMTP sending only with fake settings in the test suite. I did not send a live email from the deployed app.

**What I cut, and why**

- No accounts, no database and no inbox sync. They add effort without helping show the core flow.
- No scraping of LinkedIn or other sites. It breaks the sites' rules, and the brief says to respect them.
- No free-text generation by a model. Template drafts are easy to check, and a model can invent a connection that doesn't exist.

## Beyond the product

**What I would add.** The first thing I'd do is test it with a small group of job seekers. I'd measure how many recommendations they actually want to contact, how often they correct the evidence, and how many emails get a useful reply. I'd read why people dismiss matches before changing any weights. After that:

- Match on a specific job posting, not only on the company.
- Show when each fact was last checked, and refresh facts one field at a time.
- Let founders suggest corrections or opt out.
- Put warm introductions and public hiring routes ahead of cold email when they exist.
- Widen the data beyond YC, with a clear process for adding companies.

**How I'd build it to scale.**

- Move user data to Postgres on Supabase, with authentication and row-level security.
- Store the source and date on each individual fact.
- Cache MX lookups by domain and queue source reviews in the background.
- Add small daily sending limits, opt-out handling and consent-aware reminders before any real sending.

**If I owned the product.** I'd measure success by replies and interviews, not emails sent. The risk in a tool like this is turning into a spam cannon, so I'd keep it focused on a few well-researched emails per person. That is the version a founder will want to answer, and the version that holds up if the tool grows.
