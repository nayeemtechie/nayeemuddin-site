---
title: What will this AI feature cost to run?
short: Price an AI feature
description: Put in your traffic and your provider’s prices. See the monthly bill, and which change would cut it most.
keywords: cost, price, pricing, tokens, budget, LLM, inference, cache
widget: cost
date: 2026-12-30
---

## How to use this

The prices in the boxes are **examples, not quotes**. Replace them with the current figures from your provider’s pricing page. A token is a chunk of text, roughly three quarters of an English word. [Here is how text becomes tokens](/tokenization/).

## What usually surprises people

- **You pay for the text you send, every time.** Instructions, chat history and retrieved documents go along with each request.
- **Agents multiply the bill.** If one request makes six model calls, change “model calls per request” to 6 and watch.
- **The biggest saving is often a routing decision.** Plenty of requests don’t need your best model. Test that on real examples before you switch.

It’s a useful number to know early, next to what the feature is expected to save or improve.

## How this demo works

A month is 30 days. Reused input is charged at a tenth of the normal input price, and the smaller model at a fifth of the larger one. Both are assumptions, so check them against your provider. Hosting, storage and people’s time are not included.
