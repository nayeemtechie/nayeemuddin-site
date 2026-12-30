---
title: Is the new version really better, or just lucky?
short: Test two AI versions
description: Version A passes 84% of your tests and version B passes 90%. Before you ship B, check whether you ran enough tests to know.
keywords: evals, eval, evaluation, testing, test set, benchmark, quality, statistics, A/B
widget: evals
date: 2026-12-30
---

## Why the bars overlap

A test score is a sample. Run a different 50 tests and you’d get a slightly different number. The bar shows the range the true score could reasonably sit in.

With 50 tests, 84% and 90% look different and could easily be luck. You’d need about 490 tests for each version to have a good chance of proving a gap that size.

## What to do about it

- **Collect tests from real use.** Failures people actually hit are worth more than examples you made up.
- **Look for big gains first.** A jump from 60% to 85% shows up in a small test set. A jump from 88% to 90% doesn’t.
- **Compare on the same tests.** Running both versions on identical tests and studying only where they disagree can reach an answer with fewer.
- **Read the failures.** The score says which version won. The failures tell you what to fix.

## How this demo works

The bars are 95% Wilson intervals, and the verdict comes from a two-proportion z-test at the 5% level. The “tests needed” figure aims for an 80% chance of spotting the gap. It treats the two versions as tested on separate samples, which makes it cautious if you use the same tests for both.
