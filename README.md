# nayeemuddin.com

Nayeemuddin Mohammed's personal blog. Articles are Markdown files. GitHub builds and hosts the site. Running cost: $0, apart from the domain name.

    content/*.md -> GitHub Action (test, build) -> GitHub Pages -> nayeemuddin.com

| Address | What it is | Where it runs |
|---|---|---|
| nayeemuddin.com | Personal blog: articles, demos, glossary | This repo, GitHub Pages |
| ai.nayeemuddin.com | AI Pulse, daily | `ai-daily-brief`, GitHub Pages |
| retail.nayeemuddin.com (planned) | Commerce Intelligence Radar, weekly | `competitive_intel_tracking`, Netlify |

## Write an article

Add a file to `content/articles/`. The file name becomes the address. In GitHub: Add file, Create new file, then commit.

    ---
    title: What I learned tuning hybrid search
    description: One sentence that makes someone want to read it.
    topic: Search
    keywords: words people might search for
    date: 2027-01-10
    ---

    Your text, in Markdown.

`topic` is one of: AI in production, How AI works, Search and relevance, Software architecture, Technology decisions. A topic shows up on the site once it has an article. Add `lab: hybrid-search` (or `agent-reliability`, `ai-evals`, `ai-feature-cost`) to link an article to a demo. Images go in `src/img/` and need a description: `![What it shows](/img/name.webp)`.

Edit `content/about.md` and `content/beyond-work.md` the same way. Project details are in `site.config.json`. Headlines from AI Pulse and the Radar refresh every morning; if a feed is down, the saved copy in `content/feeds/` is used.

## House rules

This is a personal learning blog. A test stops the site publishing if a page contains wording that offers services. Before publishing, also check that an article names no employer or customer, uses only public information, and links its sources.

## The glossary

`content/glossary.json` holds one line per term: the term, its meaning, and the article or demo to link to (`null` for none).

## The field guide

`content/field-guide.json` lists the eight skills. When you publish something for a skill, add its file name to `links` (`lab/name` for a demo). A skill with no links says “Not written yet”.

## The Lab

The demos are in `src/lab.js` and their text is in `content/lab/`. The tests check that numbers quoted in the text match what the demos calculate.

Every page gets its own preview picture for LinkedIn, drawn from its title by `scripts/cards.mjs`.

## Commands

    npm ci
    npm test        # links, old addresses, search quality
    npm run build   # writes dist/

## Move from WordPress

Keep WordPress running until step 6.

1. In this repo: Settings, Pages, Source: **GitHub Actions**. Run the Publish workflow and check the github.io address.
2. In Hostinger, export WordPress (Tools, Export) and download a full backup. Take a screenshot of every DNS record.
3. On GitHub, verify `nayeemuddin.com` under your account's Settings, Pages. This stops anyone else claiming it.
4. In this repo: Settings, Pages, Custom domain: `nayeemuddin.com`.
5. In Hostinger DNS, change only these records:
   - Remove the existing `A`, `AAAA` or `ALIAS` records for `@`. Add four `A` records for `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
   - Set `www` to a `CNAME` for `nayeemtechie.github.io`.
   - **Do not touch** `ai`, or any `MX` or `TXT` record. Those run AI Pulse and email.
6. When the site opens with a padlock, turn on **Enforce HTTPS**. Wait two weeks, then cancel WordPress hosting. **Keep the domain registration**, and check first whether any email address depends on the hosting plan.

To go back, restore the old `@` and `www` records from the screenshot.

## Old addresses

Nine articles keep their old address. The rest are listed under `redirects` in `site.config.json`.
