<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# SVARANTHA WorkMate — Development Instructions

## Project identity
SVARANTHA WorkMate is a Kannada-first AI productivity agent built by Shivaantha Technologies for the Sarvam Year-End Hackathon.

## Core objective
Allow users to speak natural Kannada instructions and have the application understand, execute and confirm real productivity actions.

## Technology
- Next.js App Router
- React and TypeScript
- Tailwind CSS
- Sarvam Saaras v4
- Sarvam 105B
- Sarvam Bulbul v4 Flash
- PostgreSQL
- Prisma
- Vercel

## Architecture rules
1. Keep Sarvam API calls server-side.
2. Use typed service modules for all external AI integrations.
3. Use structured tool calling for agent execution.
4. Validate every tool argument using Zod.
5. Never let the LLM execute database queries directly.
6. Persist tasks, reminders and agent execution history.
7. Use Asia/Kolkata for date and time interpretation.
8. Handle Kannada Unicode correctly.
9. Maintain clear separation between UI, AI services, agent logic and database access.
10. Never expose API keys, secrets or internal execution details.

## Product rules
- Kannada is the primary interaction language.
- The interface should be modern, minimal and responsive.
- The agent must execute real actions, not simulate successful actions.
- Confirm ambiguous instructions before executing.
- Confirm irreversible actions before deletion.
- Show meaningful error messages.
- Keep conversation context where required.

## Development rules
- Use strict TypeScript.
- Avoid unnecessary dependencies.
- Do not introduce Supabase or MongoDB.
- Do not hardcode API keys.
- Do not fabricate successful API responses.
- Test each integration independently before combining services.
- Commit meaningful working changes regularly.

## Scope priority
1. Voice capture.
2. Kannada speech recognition.
3. Sarvam 105B reasoning and tool calling.
4. Task and reminder execution.
5. Kannada speech generation.
6. Dashboard and history.
7. Deployment and documentation.

Build the smallest complete working product before introducing additional features.
