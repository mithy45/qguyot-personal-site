---
title: "Turning a security scan into a real remediation — across a cloud microservices fleet"
summary: "A scan flags dozens of your services as potentially affected by a critical vulnerability. Patching indiscriminately isn't the job; knowing which services are actually affected, which are actually exploitable, and in what order to fix them without disrupting production — that's the job."
date: 2026-12-04
lang: "en"
tag: "Security"
tech: ["Containers", "CI/CD"]
translationKey: "security-remediation"
---

Sooner or later, a security report lands on a platform team: dozens of services, across several cloud projects, flagged as potentially affected by a critical vulnerability — an out-of-date runtime, a vulnerable base image, a flagged dependency. The report is a flat list with no verdict. Patching everything indiscriminately is slow, risky, and often misses the point. The real questions are: **which services are actually affected, which are actually exploitable, and in what order should they be fixed without disrupting production?**

The following is the method I apply across a fleet of containerized microservices on managed cloud. It transfers to any fleet, any cloud, and any CVE.

## From a raw report to an actionable inventory

The scan output is typically a flat CSV: asset identifiers, a scope field, and an empty `Status` column. It is unusable as-is. First pass:

- filter down to the assets that are actually yours, and set the rest aside to hand to the teams that own them;
- group the individual deployed instances back into the **services** they belong to — a scanner reports instances, but remediation happens at the service level.

The result is something that can be reasoned about: *N services, across these environments.*

## Don't trust the manifest — verify what is actually deployed

The tempting shortcut is to open each repository's Dockerfile (or lockfile) and read the version. **It should not be trusted.**

A **floating base-image or dependency tag** means the manifest states one thing while the deployed artifact could be anything, built at any time. The cloud console is no help either: it shows the image and its digest, not the versions running inside.

The only ground truth is the **deployed artifact itself**. Read each image's configuration directly from the registry and extract the versions that will actually execute. Do this for **every deployed revision, in every environment**, to obtain verified verdicts rather than verdicts inferred from a manifest that may not reflect what shipped. This immediately surfaces the traps: artifacts whose declared version differs from what is actually running, and release metadata that does not match the deployed image. The registry reflects reality.

## "Flagged" is not "exploitable"

A scanner matches versions; it does not know your context. Both panic and dismissal are mistakes. For each finding, check the **real conditions**:

- whether the vulnerable code path is actually reachable in how the component is used;
- whether the service is **exposed** (public ingress) or internal-only;
- what sits in front of it (authentication, a gateway, network controls);
- whether the runtime environment meets the exploit's prerequisites.

Where a condition cannot be ruled out, assume the **worst case**. The result is neither "everything is critical" nor "nothing to address" — it is a precise, per-service applicability assessment.

## Fix order: contain first, then patch

- **Interim mitigation, where one exists.** A configuration toggle, a feature flag, a gateway rule — something that neutralizes the risk quickly, ideally without a rebuild. Applied **first to the internet-exposed production services**.
- **The real fix — two routes.** Either **rebuild on an up-to-date base runtime** (a major-version upgrade that *already* carries the fix), or **pin a specific patched version**. Choose whichever is less disruptive — ideally with no application code change — but arrive at a **pinned** result either way: a floating tag is precisely why no one could prove what was running in the first place.
- **Staged rollout.** dev → integration → pre-production → production, with functional and non-regression tests at each stage, hotfixing from the production tag when the main branch is not releasable.
- **Confirm.** Re-verify the deployed artifacts, and have the security scan re-run to close the loop.

## Principles that transfer to any fleet

- **Pin versions.** A floating tag is convenient and untraceable; if you cannot prove what is deployed, you cannot secure it.
- **A version upgrade often beats a back-port.** Rebuilding on a current base runtime that already carries the fix is usually simpler — and more durable — than patching an old one in place.
- **The manifest is intent, not reality.** Verify the deployed artifact, from the registry.
- **"Scanned as affected" and "exploitable in your context" are different questions.** Answer the second one deliberately, before either panicking or dismissing.
- **Fix the exposed, reachable services first.** A scan report is a starting point, not a priority list.

There is no repository to share here — this is an operations-and-security exercise, not a library. But the method is the transferable part: turn the report into services, verify what is actually deployed, scope the real exploitability, mitigate the exposed services first, then patch with pinned versions and prove it.
