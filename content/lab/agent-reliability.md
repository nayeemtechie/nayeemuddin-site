---
title: Why a 95% reliable AI agent fails most jobs
short: Break an AI agent
description: An agent that gets each step right 95% of the time sounds safe. Give it a job with 20 steps and see how many it finishes.
keywords: agent, agents, agentic, reliability, evaluation, production, guardrails
widget: agent
date: 2026-12-30
---

## Small mistakes multiply

If every step has to be right, the chances multiply. At 95% per step, a 20-step job finishes correctly about 36 times in 100. A demo has three steps and one try. A real job can have twenty, and run every day.

## Three ways to fix it

- **Cut the steps.** Ordinary code should do anything ordinary code can do. Going from 20 steps to 8 lifts the result from 36 to 66 in 100, with the same model.
- **Check the work.** Test each result against something solid, such as a schema, a total or a rule, and retry when it fails. Catching 80% of mistakes takes the 20-step job from 36 to about 79.
- **Put a person at the step that can’t be undone.** Payments, deletions and messages to other people deserve a yes from someone.

A better model helps too, but look at how much the first two give you before you wait for one.

## How this demo works

It assumes that each step succeeds or fails independently, that one wrong step spoils the job, and that a caught mistake gets one more try. Real agents are messier: some errors don’t matter, and some cause others. The shape of the curve is the lesson, not the exact number.
