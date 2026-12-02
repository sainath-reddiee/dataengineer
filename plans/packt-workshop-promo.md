# Packt workshop promotion: Production ML Engineering (Dec 5, 2026)

Partner contact: Rohit Shahi, Packt Publishing. Event: Saturday, December 5, 2026, 9:30 a.m. EST, live and hands-on, instructor Hadelin de Ponteves.

Tracking link (use exactly as given, do not edit or shorten):

```
https://www.eventbrite.com/e/production-ml-engineering-for-real-world-ml-applications-tickets-2003811766936?aff=dht&discount=DHT20
```

The link already applies the DHT20 community discount (20% off). Every placement must say it is sponsored or an affiliate link.

## What is already live in the repo

- `src/data/activeSponsors.json` has the campaign (token `sp_7e41b9c2d6a0`, placement `resource_reference`, live 2026-12-02 to 2026-12-05).
- The card appears at the end of articles in the WordPress category `ai` or tagged `ml`, `mlops`, `llm`, `rag`, `agent`, `agents` or `mcp`. One sponsor per page, labeled "Sponsored · affiliate link", link is `rel="sponsored nofollow"`.
- The poster is `public/assets/sponsors/packt-production-ml-workshop.webp`.
- The campaign switches itself off after December 5 (the card checks the date in the visitor's browser). Set `active` to `false` to pull it earlier.
- Impressions and clicks show on the sponsor dashboard: `DEHUB_SPONSOR_SECRET=<secret> node scripts/sponsorDashboardLink.js sp_7e41b9c2d6a0`. Packt tracks registrations on their side through the `aff=dht` parameter.

## Before you promote

1. Confirm the affiliate agreement Rohit mentioned is signed and what commission applies. The emails so far only promise to share it.
2. Confirm the DHT20 code and the link work in a private window (the page should show 20% off at checkout).
3. Ask Rohit for the tracking links for December 12 (private local LLM system) and December 19 (LangGraph research agents). The plain Eventbrite URLs in his email carry no `aff=dht`, so they would not credit you. Add each as another entry in `activeSponsors.json` once the links arrive.

## Newsletter blurb (send or schedule by Dec 3)

Subject: Live workshop this Saturday: Production ML Engineering

> Sponsored: Packt Publishing (affiliate link, I may earn a commission if you register)
>
> Most ML tutorials stop at the notebook. This Saturday, December 5 at 9:30 a.m. EST, Packt is running a live, hands-on workshop with Hadelin de Ponteves on what happens after that: deploying a model as an API, validating it, and monitoring it for data drift in a real-world case study.
>
> Readers of DataEngineer Hub get 20% off with the link below (code DHT20 is already applied).
>
> Register with 20% off: https://www.eventbrite.com/e/production-ml-engineering-for-real-world-ml-applications-tickets-2003811766936?aff=dht&discount=DHT20

Do not send this through the article-notification newsletter flow without checking it, because that flow is built for new-article emails.

## LinkedIn post

> Live workshop this Saturday (Dec 5, 9:30 a.m. EST): Production ML Engineering for Real-World ML Applications, run by Packt with Hadelin de Ponteves.
>
> What it covers: shipping models as APIs, detecting data drift and debugging failing pipelines, and building and monitoring an end-to-end ML app.
>
> If you work on the data side of ML, drift and pipeline failures are where most production problems start. Readers of my blog get 20% off through this link (affiliate link, I may earn a commission): [link]
>
> #MLOps #DataEngineering #MachineLearning

## X / short post

> Live Packt workshop Sat Dec 5, 9:30am EST: Production ML Engineering. Deploy models as APIs, catch data drift, monitor an end-to-end ML app. 20% off with my link (affiliate): [link]

## Reminder post (Dec 4 evening or Dec 5 morning)

> Starting in a few hours: the Production ML Engineering workshop, 9:30 a.m. EST today. 20% off link (affiliate): [link]

## Optional: sponsored announcement post (WordPress)

Create it in the Announcements category (`announcements`); the site labels it, noindexes it and marks links `rel="sponsored nofollow"` automatically (see `plans/sponsor-playbook.md`). Body:

> **Live workshop: Production ML Engineering for Real-World ML Applications**
>
> Packt Publishing is running a live, hands-on workshop on Saturday, December 5, 2026 at 9:30 a.m. EST, taught by Hadelin de Ponteves (AI and machine learning educator, bestselling instructor, co-founder of SuperDataScience).
>
> Participants learn to ship models as APIs, detect data drift and debug failing pipelines, and build and monitor an end-to-end ML app. The session uses a real-world ML case study covering reproducible experiments, model evaluation and drift monitoring.
>
> DataEngineer Hub readers get 20% off. The link below applies the community code DHT20. Registration link: https://www.eventbrite.com/e/production-ml-engineering-for-real-world-ml-applications-tickets-2003811766936?aff=dht&discount=DHT20
>
> Disclosure: this is a promotional partnership with Packt. DataEngineer Hub may earn a commission on registrations made through this link.

Upload the poster as the featured image if you want it on the post.
