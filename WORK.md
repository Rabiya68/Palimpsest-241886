# Work record — Rabiya 241886

Course CS 301 L, BSCS-5C. The private repository issue #1 tracks the user outcomes on BOARD.md. The implementation branch feeds PR #2. The supplied ZIP was the only starting source. The exact input commit is retained in the local Git bundle under exact-starter-input. The GitHub starter tag places the inherited workflow under ops until workflow authorization was available.

## Decisions and self-review

1. Catalogue errors concern boxes. A per-card counter excludes valid arrangements when two claims in one box fail. Commit 73f3962 counts sets of box names and keeps the rejected claims for inspection. The same-box unit test and independent path enumeration exercise the distinction. Revisit if evidence policy changes to card-specific reliability.
2. Equal-sized subsets may contain different physical orders. The inherited planner keyed mainly on size and truncated the tree. The new solver uses answer masks, credits, remaining inspections and blank status. It explores until settlement or exhaustion. An independent tree checks every root at two credits. A larger budget or dense wildcard catalogue could require compressed state representations. Exhaustive enumeration remains exponential.
3. A delete-on-write cache can be repopulated by a slower old read. Commit 194895f uses versioned keys and a PostgreSQL version check. This trades a durable lookup per hit for correctness. Reconsider if traces show database saturation and an equally consistent alternative is available.
4. Commit 349f08d introduced frozen navigation and replay. The historian can follow the original and replacement directly in one ledger. The browser checks the two versions. The operator must still validate usability with an independent reader.
5. Commit f5ae4ab shared proxy failure state after 180 timeouts. The repeated outage had no missing writes. Commit 211b6ee removed the unused npm toolchain from the runtime after a scan finding. The next CI run 53101586532 passed. The rollback client now retries health probes after an edge replacement caused a connection reset.

## AI assistance

OpenAI Codex assisted with reading the brief, implementing the algorithms, API, UI, tests, operations, Git workflow, evidence collection and report. Its proposed cache design was checked against a wrong-version scenario and a live outage. Its policy was checked with a separate row solver, direct recursion and seeded data. Its initial deployment assumptions were revised after an unavailable action tag, a scan failure and the proxy timeout trial. Both independent calculations were generated with AI assistance. These are algorithmic cross-checks, not a second human review. The student should reproduce the commands and explain the decisions in the viva.

## Human usability protocol

No independent participant was available. Give a reader only the Ash ledger URL at v10. Ask which answer was replaced, who replaced it, why and which earlier version first showed a conflict. Record elapsed seconds, incorrect navigation and the first point of hesitation. The existing design labels superseded records and links versions. Compare with a repeat attempt after addressing any observed confusion. Record both observations and avoid publishing personal details. Expected evidence is examiner, L3 no at v7, yes at v8, second reading of the archived image.

## Demonstration changes

Change only a draft strip orientation, explain the rejection and restore the ranked order. Preview one omitted reading in the ledger. For a server demonstration set the small independent planner budget to three in both calls in the root comparison test. Rebuild and run the test, compare all first actions and restore the original fixture. For a surprise collection keep the original journal and run it with the replay command.
