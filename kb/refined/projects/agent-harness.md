---
title: Agent Harness — multi-agent SDLC automation built bottom-up
section: projects
tags: [agent-harness, multi-agent, sdlc, claude-code, cursor, skills, github-bot, docker-compose, developer-velocity]
sources: [raw/2026-09-03-projects-agent-harness.md, resume Aug 2026]
updated: 2026-12-10
status: draft
---

# What it is

The harness takes a project, collects requirements from human developers, and decomposes the work as a tree: project → epics → issues → workable tasks, which multiple agents then execute. Each task is served by dedicated coder, reviewer, and tester agents, with human-in-the-loop review gates at every level.

It grew out of Digital Double, a voice-AI education project I built with Stanford GSB professors, where I was trying to boost my own productivity. Today that project's day-to-day development runs through the harness at full product velocity. The harness is a personal project, not a product; Jun plans to open-source it later (Jun, 2026-12-09).

A demo video (85 seconds, `public/media/agent-harness.mp4`) sits at the top of the article: the whole loop from requirements to merged work, and how the system learns in between.

# The philosophy: foundation first

Most multi-agent frameworks start from an org chart. You define a Product Manager, a Tech Lead, an Engineer, and hope the agents can reliably get work done that way — but you never actually know how well they perform. I didn't want to burn tokens or trust luck. I wanted a firm, stable foundation.

So the rule became: nothing gets automated until I have run it by hand and seen it work.

# How it started

I was using Cursor and Claude Code on Digital Double and noticed my workflow was already regular: given a feature, design it, implement it, review it. I also noticed that agents with fresh context windows, each handling one specific part of the process, gave better results and used fewer tokens than one long session.

I turned the workflow into skills, ran them manually, and refined them with repo-specific domain knowledge. Once each skill was verified, I put a facilitator on top:

1. Facilitator — decomposes a feature into workable tasks.
2. Worker — implements the design.
3. Reviewer — reviews the code.
4. Test Auditor and Tester — verify the implementation.

Automation simply triggers a proven skill in a fresh session. That is the whole trick.

# Building bottom-up

- Issue level first. I refined issue creation, triage, and design skills, testing manually until they reliably resolved issues.
- Tooling as the skills demanded it: Docker Compose on isolated ports so concurrent tasks don't collide, scripts for automated end-to-end tests, and an agent browser tool to inspect the frontend.
- Epics next. With the issue level proven and automated, I added epic-level handling so larger chunks run automatically or semi-automatically with a human in the loop.
- GitHub integration. A bot ensures every PR links to an issue and is assigned to a human developer, so velocity can be tracked for humans and bots alike, by resolved issues and tasks.

Because every layer sits on manually tested operations, the system feels solid. I am not inventing a new way to work; I am automating the tedious, repetitive steps of a way that already worked.

# What my job became

With the harness in place, my work reduced to two things: saying what I want, and verifying that what came back is what I actually wanted. Everything in between — design, implementation, review, testing — is the agents' job.

So a day starts like this. First I look at what got done overnight and which of it is flagged for me to check by hand. I verify those: for a bug fix, exercise the original feature and confirm it's gone; for a new feature, use it and ask whether it matches what I had in mind. Then I step back and look at where the whole feature stands. And then I ask myself whether I have new requirements — usually about how some specific piece should actually behave — and write them down for the agents to pick up.

Requirements in, verification out. The implementation loop runs on its own.

# Verification and human approval

*(Added 2026-12-09 from facts Jun confirmed on 2026-10-26, 2026-10-27 and 2026-11-13.)*

- For every issue the harness writes explicit verification criteria from the issue description. Every technical design covers both the feature and how it will be verified. Each criterion is recorded with its status.
- A verification setup is built with each feature: tools that let an agent open the dev environment, plus test fixtures (seeded users, specific scenarios).
- A verifier agent operates the running full-stack app in a browser, checks each criterion and records a verdict. Evidence is saved as a text summary, screenshots, or short videos for human review.
- A facilitator agent decides, per failed criterion: fix, escalate to a human, close as won't-fix, or split an issue that is too large.
- Agents review and validate every PR and escalate to a human when needed.
- Tasks are chained by dependency into a DAG under the project → epics → issues → tasks tree.
- Qualitative result only: without the loop many criteria failed, mostly at integration points between independently built parts; work that passes verification rarely needs rework on human review (no rework rate measured).
- Measured on one repository (Jun, 2026-12-10): about 68% of tasks finish with a clear pass on verification and no human intervention. The figure is specific to that repository; documentation completeness, tooling and verification infrastructure all affect it.

# Recovery and self-maintenance

*(Added 2026-12-10 from facts Jun confirmed on 2026-10-26 and 2026-12-10.)*

- Recovery: workers pull tasks like CI runners; after a worker dies or restarts, in-progress tasks are found and resumed from saved history.
- Document-code consistency: on each PR a reviewer agent checks that the code matches the documentation; if not, it posts a blocking comment so the docs are updated with the code change.
- Path-triggered code-owner context: special context is recorded in markdown files in a specific folder, each tied to the paths it covers. When a PR changes files under one of those paths, the system pulls that file into the review and the code-owner agent checks the change against it, so agents do not break code-owner rules or miss that context.

# Learning loop

*(Added 2026-12-10 from facts Jun confirmed on 2026-12-10.)*

- Retrospectives: at the end of each task the agents (worker and reviewer) run a retrospective and find what did not work well.
- Findings update one of three places, each through an automatically opened PR: the skills, the centralized documents, and the path-triggered code-owner context documents. If the problem came from an out-of-date document, the document is fixed rather than a skill. Retrospectives are also how the code-owner context documents stay in sync.
- Periodic quality review: scheduled reviews of code quality, skill quality and documentation. Their findings become ordinary tasks (refactors, skill updates, doc updates) that go through the same loop. The purpose is to reduce the repository's entropy as changes accumulate.
- Agent PRs therefore cover several types, not only features: fix, feat, test, docs, refactor.

# Results

About 900 merged PRs a week, up from about 100, driven by improvements to the harness. One engineer runs the system, answering escalated questions. Self-reported.

*(2026-12-09: replaces "10x+ single-developer velocity, roughly 70 PRs per repo per developer" and the comparison against Claude Code and Codex baselines. The 70 figure had no time period, and no baseline comparison with a stated method exists.)*

# What's next

Epics are done; the last layer is full projects. The target is a challenge like Cursor's SQLite benchmark — implementing an SQLite database purely from requirements — with great results at much lower cost.

# Why not an existing framework

I looked at popular multi-agent UIs and frameworks, and at Paperclip, before building this. Generic multi-agent frameworks mostly ask you to define agents and skills without a clear tree structure or execution loop. Paperclip works one level up, with concepts like "digital employees." Both are top-down solutions without a proven foundation underneath.

# Acknowledgements

The web interface shown in the demo video is built on [Multica](https://github.com/multica-ai/multica), the open-source workspace for human + agent teams. I used its frontend as the base and built the harness on top of it. Thank you to the Multica team for building it in the open.

# To verify

- Name of the harness; open-source date (the plan to open-source is confirmed, 2026-12-09).
- Runtime details (Claude Code sessions vs. API, how the task DAG/state is stored, GitHub bot implementation).
- Hardest failure mode fixed and what remains unsolved; where the human sits in a typical day.
- Whether the same harness drives the fly-brain research experiments.
