---
title: Can one search setting please everyone?
short: Tune a hybrid search
description: Old search matches words. AI search matches meaning. Move one slider and try to get four shoppers what they wanted.
keywords: hybrid search, vector, keyword, BM25, embeddings, relevance tuning
widget: hybrid
date: 2026-12-30
---

## What you just saw

**Matching words** is brilliant at exact things. Type a part number and it finds that part. But it has no idea that a poncho lined with fleece is “something warm”.

**Matching meaning** understands the poncho. But two part numbers that differ by a couple of digits look almost the same to it, and it cares less than you’d expect about a color.

So most serious search systems run both and blend the scores. That blend is called **hybrid search**.

## The part that catches teams out

You found a setting that works for four searches. A real store gets thousands of different searches every day, and a setting that rescues one can quietly break another.

- **Never tune on one search.** Fixing the query someone complained about is how other queries get worse.
- **Keep a test set.** Collect real searches with the product people wanted, and re-run all of them on every change.
- **Treat codes differently.** If a search looks like a part number, it may deserve its own route.

## How this demo works

The word score is BM25, a formula many search engines use. The meaning score is cosine similarity between short lists of numbers that stand for each product. I set those numbers by hand so the demo stays small. A real system gets them from a trained model.
