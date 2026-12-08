---
title: "Turning a security scan into a real remediation — across a cloud microservices fleet"
summary: "A scan flags dozens of your services as potentially affected by a critical vulnerability. Patching blindly isn't the job; knowing which services are actually affected, which are actually exploitable, and in what order to fix them without breaking production — that's the job."
date: 2026-12-04
lang: "en"
tag: "Security"
---

Sooner or later a security report lands on a platform team: dozens of services, across your cloud projects, flagged as potentially affected by a critical vulnerability — an out-of-date runtime, a vulnerable base image, a flagged dependency. The report is a flat list with no verdict. Patching everything blindly is slow, risky, and often misses the point. The real questions are: **which services are actually affected, which are actually exploitable, and in what order do we fix them without breaking production?**

Here's the method I use, across a fleet of containerized microservices on managed cloud. It transfers to any fleet, any cloud, any CVE.

## From a raw report to an actionable inventory

The scan output is usually a flat CSV: asset identifiers, a scope field, a `Status` column that's empty. Useless as-is. First pass:

- filter to the assets that are actually yours, and set the rest aside to hand to the teams that own them;
- group the individual deployed instances back into the **services** they belong to — a scanner reports instances, but you remediate services.

Now you have something to reason about: *N services, across these environments.*

## Don't trust the manifest — verify what's actually deployed

The tempting shortcut is to open each repository's Dockerfile (or lockfile) and read the version. **Don't trust it.**

A **floating base-image or dependency tag** means the manifest says one thing while the deployed artifact could be anything, built at any time. The cloud console doesn't help either — it shows the image and its digest, not the versions running inside.

The only ground truth is the **deployed artifact itself**. Read each image's config straight from the registry and extract the versions that will actually execute. Do it for **every deployed revision, in every environment**, so you get verified verdicts — not verdicts inferred from a manifest that may not reflect what shipped. This immediately surfaces the traps: artifacts whose declared version differs from what's really running, and release metadata that doesn't match the deployed image. The registry doesn't lie.

## "Flagged" is not "exploitable"

A scanner matches versions; it doesn't know your context. Panic and dismissal are both wrong. For each finding, check the **real conditions**:

- is the vulnerable code path actually reachable in how you use the component;
- is the service **exposed** (public ingress) or internal-only;
- what sits in front of it (authentication, a gateway, network controls);
- does the runtime environment meet the exploit's prerequisites.

Where a condition can't be ruled out, keep the **worst case**. The result isn't "everything is on fire" or "nothing to see here" — it's a precise, per-service applicability call.

## Fix order: stop the bleeding, then patch

- **Interim mitigation, when one exists.** A config toggle, a feature flag, a gateway rule — something that neutralizes the risk fast, ideally with no rebuild. Applied **first to the internet-exposed production services**.
- **The real fix — two ways in.** Either **rebuild on an up-to-date base runtime** (a major-version bump that *already* carries the fix), or **pin a specific patched version**. Pick whichever is less disruptive — ideally with no application code change — but land on a **pinned** result either way: a floating tag is *why* nobody could prove what was running in the first place.
- **Staged rollout.** dev → integration → pre-prod → prod, with functional and non-regression tests at each gate, hotfixing from the production tag when the main branch isn't releasable.
- **Confirm.** Re-verify the deployed artifacts, and have the security scan re-run to close the loop.

## What I'd tell any team

- **Pin versions.** A floating tag is convenient and untraceable; if you can't prove what's deployed, you can't secure it.
- **A version bump often beats a back-port.** Rebuilding on a current base runtime that already carries the fix is usually simpler — and more durable — than patching an old one in place.
- **The manifest is intent, not reality.** Verify the deployed artifact, from the registry.
- **"Scanned as affected" and "exploitable in your context" are different questions.** Answer the second one, deliberately, before you panic or dismiss.
- **Fix the exposed, reachable ones first.** A scan report is a starting point, not a priority list.

There's no repo to share here — this is an operations-and-security exercise, not a library. But the method is the transferable part: turn the report into services, verify what's really deployed, scope the actual exploitability, mitigate the exposed first, then patch with pinned versions and prove it.
