## Approach

I built Firstline for a student who wants an engineering role at an Indian startup and knows very few people there. I used the public Mapped product tour and signup page as references for the sequence, from background through review and outreach. I did not create a Mapped account or inspect its signed-in screens. My version uses a curated startup directory and shows the evidence behind each match. The fictional CV is there so someone can try the whole flow without supplying personal data.

## Data sourcing

I chose 40 startups and 81 founders from public Y Combinator India directory entries and individual company profiles. I looked for products that could involve backend systems, data engineering or applied ML, such as voice infrastructure, API gateways, reconciliation and document processing. I included companies outside Bengaluru where I could find credible matches. I used company pages to check selected hiring and funding details. I kept a source link with each field group, paraphrased product descriptions and wrote the why-work-here notes as my own judgment. I left uncertain background or funding details blank. I did not scrape LinkedIn or collect founder inboxes. The sample skews toward YC and Bengaluru. [YC India directory](https://www.ycombinator.com/companies/location/india)

## Email-finding method

I would start with the company’s public domain and look for evidence of its address convention in official contacts or a finder with source attribution. The demo generates common candidates such as first, first.last and f.last, then looks up MX records. A valid MX shows the domain has configured a mail exchanger. I keep all candidate mailboxes unverified, even when MX is present. For actual verification I would send the best candidate to a paid verifier where permitted, keep catch-all and inconclusive results separate, and prefer an official contact route when evidence is weak.

An SMTP recipient check asks a mail server if it will accept a recipient before any message body is transmitted. In theory that costs little if DNS and network access are already available. In practice many servers accept all names, rate-limit checks or block probing, so an accepted recipient is weak evidence. I did not probe founder servers. For 1,000 founders I would budget for lookup and verification separately and start with one evidence-backed candidate per founder.

## Matching and personalisation

I count each signal once. Shared college is worth 40, a shared past employer 30, skill overlap 15, same city 8, shared topic 5 and a linked public jobs page 2. An employer or college connection is a stronger opening than a location or job-board signal. I use exact normalized comparisons, including a few city aliases, and show the values and sources. Jobs pages get a small weight because they can go stale and may not have a role for a new grad.

I write the draft from at most two overlaps, with a neutral introduction when there are none. A college or employer claim must be present in both records. A topic or skill claim uses the user’s fact and the company’s published product scope. The recipient’s name, company, user’s role preference and signature come from their respective fields. The editor preserves the evidence used for the generated version. I expect the user to check any claims they add.

## Tools and AI used

I used Codex for implementation, tests and drafting this documentation. The default path uses PDF text extraction, keyword and field rules, and deterministic email templates. It runs without accounts or keys. I included a switch for Ollama or Groq. The optional model can suggest verbatim CV skills and choose between pre-approved draft phrasings. The app accepts only approved output choices and falls back to deterministic output when the provider fails or returns an invalid response. If I enable Groq, the selected CV excerpts and draft variants go to the provider. I would leave it off for a demo with personal CVs.

## Tech stack and architecture

I used Next.js App Router with TypeScript and Tailwind. The server-side routes parse CVs, rank founders, generate drafts, check MX and log a test send. The directory lives in a versioned JSON file. Uploaded CVs are processed per request, while the reviewed profile, edited drafts and tracker persist in browser localStorage. Test delivery defaults to dry run. Optional authenticated SMTP uses the server-configured test mailbox for both sender and recipient and requires a test token.

## Costs

I designed the demo to run on Vercel Hobby with zero hosting, database and model charges within its usage limits. Local Ollama uses the machine's compute. At higher volume I would track function invocations, PDF processing time, DNS cache hit rate and verification spending. [Vercel Hobby plan](https://vercel.com/docs/plans/hobby)

- DIY patterns and MX cost approximately $0 per 1,000 founders with an existing DNS resolver. An authorized self-managed SMTP verification experiment may have near-zero marginal compute cost, with additional work and infrastructure costs.
- Hunter charges one credit per address found and half a credit for separate verification, so 1,000 found and verified addresses use up to 1,500 credits. Its Starter allowance displays 2,000 credits per month, with €34/month equivalent on annual billing (€408 charged annually, €49/month implied by its undiscounted annual figure). [Hunter pricing](https://hunter.io/pricing)
- Apollo bundles contact data and verification into seats and credits. I would budget roughly $49–$99 per seat per month as a planning estimate, then check current credit limits and India coverage before assuming one seat covers 1,000 founders. [Apollo pricing](https://www.apollo.io/pricing)
- ZeroBounce publishes a $39 minimum for 2,000 validations. At that tier one candidate per founder consumes roughly $19.50 of credits per 1,000, while a first-time buyer pays $39. Finding the original candidates is a separate cost. [ZeroBounce pricing](https://www.zerobounce.net/pricing)
- NeverBounce is verification-only for this comparison. I would budget approximately $8–$15 per 1,000 candidates based on public pricing summaries and check the live quote before purchase. Checking several guesses per founder multiplies the credits needed. [NeverBounce pricing](https://www.neverbounce.com/pricing)

## Limitations and trade-offs

Scanned and password-protected PDFs need pasted text. Unusual CV layouts and school aliases can require manual corrections. I chose readable rules over model inference, so unusual phrasing can miss a real overlap. Public founder bios are incomplete and the company city can differ from where a founder lives. A cohort date and a last publicly announced round tell different stories, so both are shown separately when available. The tracker relies on manual opens and replies and shows date-based reminders in the app. Browser data is tied to one origin and device and can disappear if site data is cleared. The prototype has no inbox sync or background sends.

## Beyond the product

I would start with a small cohort of job seekers and measure how many recommendations they actually want to contact, how often they correct the suggested evidence and how many turn into useful replies. I would review why matches were dismissed before adjusting the weights. I would add job-specific matching, source refresh dates and a way for founders to suggest corrections or opt out. I would prioritize warm introductions and public hiring routes when they are available.

If more people used it, I would move user state to Postgres on Supabase with authentication and row-level policies. I would keep provenance on individual facts, cache MX by domain, queue source reviews and add consent-aware reminders. I would use confirmed replies and interviews as success measures, with small sending limits and clear opt-out handling if real sending were ever added.
