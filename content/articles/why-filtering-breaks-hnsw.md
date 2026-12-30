---
title: Why filtering breaks HNSW, and how ACORN fixes it
description: Add an “in stock” filter to vector search and good results can vanish. Here is why, and how ACORN finds a way round.
topic: Search and relevance
keywords: filters, facets, lost results, zero results, in stock
date: 2025-11-10
---

## Introduction: The “Roadblock” Problem

In vector search, we often talk about speed and accuracy. But there is a major flaw in the most popular algorithm (HNSW) that most people don’t realize until they go into production.

HNSW is great at finding *“Similar items.”* But it is terrible at finding *“Similar items… that also match a specific Filter.”*

If you add a filter (like “Must be Under $50” or “Must be In Stock”), HNSW often breaks completely. Let’s look at why, and the clever new solution called **ACORN**.

## 1. The Analogy: The Blocked Highway

Imagine you are driving to your friend **Shyam’s house**.

You know the route perfectly:

1. Drive to the Highway.
2. Exit at Main Street.
3. Turn left to reach Shyam.

**Now, apply a filter:** “Avoid Toll Roads.”

If the *only* highway to Main Street is a Toll Road, your GPS (HNSW) panics. It sees the road is “banned” by your filter. It stops. It tells you “Destination Unreachable”—even though Shyam’s house is right there, and you could have just taken a side street to get there.

This is the **Disconnected Graph** problem. HNSW relies on specific paths (links) between data points. If you filter out the items that make up the path, you can’t reach the destination.

![A traveller facing a river whose only bridge is closed](/img/hnsw-blocked-path.webp)

## 2. A Real-World Disaster: The “Out of Stock” Trap

Let’s look at a fashion store example.

**The Query:** “White Summer Dress” **The Filter:** “In Stock Only”

**How HNSW fails:**

1. The search engine finds the *perfect* White Summer Dress (Item A).
2. It uses Item A to find similar dresses (Item B and Item C).
3. **BUT:** Item A is *Out of Stock*.
4. Because the filter says “In Stock Only,” the engine hides Item A.
5. Since Item A was the “bridge” to find Item B and C, the engine never finds them either!

You end up with zero results, even though the store has plenty of white dresses in stock.

## 3. The Solution: ACORN (The “Side Street” Navigator)

A new method called **ACORN** fixes this. It gives the search engine a simple new rule:

*“If the road is blocked, ask the neighbors for a detour.”*

In our previous example:

1. ACORN sees that **Item A** matches the query (“White Dress”) but fails the filter (Out of Stock).
2. Instead of giving up, ACORN asks Item A: *“Hey, I can’t show you to the user, but who are your neighbors?”*
3. Item A points to **Item B** and **Item C**.
4. ACORN checks them. They are In Stock!
5. ACORN shows Item B and C to the user.

By hopping over the “blocked” item to check its neighbors, ACORN recovers the lost data.

![The traveller crosses by stepping stones labelled neighbours, beside the closed bridge](/img/acorn-detour.webp)

## 4. Why This Matters for Business

With a strict filter, plain HNSW can miss a large share of the relevant items. ACORN recovers many of them, because it looks past the blocked item to its neighbors.

**Where does this save the day?**

1. **Grocery Apps:** “Vegan” filter. (Don’t hide the vegan cheese just because the path went through regular cheese).
2. **Job Search:** “Remote Only” filter. (Don’t hide a remote developer job just because it was linked to an on-site job).
3. **E-Commerce:** “Size M” filter. (Don’t break the search just because the Size L version is the most popular).

## Summary

- **The Problem:** HNSW moves through data like a chain. If you filter out a link in the chain, you lose everything connected to it.
- **The Fix (ACORN):** If a link is broken, look at the “friends” of that link to find a new path.
- **The Result:** You get the speed of vector search *and* the accuracy of strict filtering.
