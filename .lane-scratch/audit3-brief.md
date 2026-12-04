You are auditing a public provenance repository at /home/pino/projects/aerarium. Read-only research. Write exactly
one file: docs/AUDIT-3-<yourmodel>.md. Do not modify any other file. Do not git commit. Do not create branches.

THE PROJECT. Two Dutch state registers that share no key: the Rijksbegroting (budget chapters, articles,
instruments) and the recipient register (who was paid). The project grades every euro by how far down a chain of
custody it survives, and publishes findings in docs/. It also covers party finance (gifts, debts, subsidies,
neveninstellingen) from a separate Bijdragenregister and the Bijdragen- en giftenregister.

HARD RULES.
- Open the database READ-ONLY: duckdb.connect('data/aerarium.duckdb', read_only=True). Never open it
  read-write. Another process may hold that lock and you must not contest it. Do not write to the store.
- data/raw/ is gitignored. Do not read, move or commit it. Do not download anything.
- Never name a Dutch person or company as foreign-linked, extremist-linked or criminal unless a cited authority
  (court, regulator, sanctions list, security service) has said so first. You are auditing arithmetic, not
  people.
- Do not reproduce any private individual's home address.
- Facts only. If you cannot verify a claim, say UNVERIFIED and say what would settle it.

YOUR JOB, in this order.

1. PRIOR-FINDINGS DISPOSITION TABLE. Read docs/AUDIT-gpt62sol.md and docs/AUDIT-2-gpt62sol.md. Build a table with
   one row per finding from those two audits: the finding, its severity, and one of FIXED / PARTLY FIXED /
   NOT FIXED / SUPERSEDED, with the file and line that settles it. The recurring failure mode in this repo is a
   figure corrected in a generator and left live in the built artifact, or a correction added in one paragraph
   while a contradicting sentence survives three sections later. Check the ARTIFACT, not the intent.

2. RECOMPUTE THE HEADLINE NUMBERS YOURSELF, from data/aerarium.duckdb and out/*.json, with your own SQL and your
   own parser. Do not trust scripts/govrun.py, scripts/flow.py or scripts/export_view.py. Compare your numbers
   to what docs/FINDING-001 through FINDING-006 and README.md actually say. Report every disagreement.

3. EIGHT SPECIFIC THINGS I WANT TESTED, because each has bitten this repository:

   a. voi/vuo AXIS. budget_line has a column `vuo` with values O (ontvangsten), U (uitgaven), V
      (verplichtingen). Confirm what each value means from the data, then verify that every total in
      docs/FINDING-006 and out/govrun.json is computed on U only, and that receipts and commitments are never
      added to expenditure. Report any place receipts, commitments, financial instruments (Leningen, Mutaties in
      rekening-courant en deposito's, Vermogensverschaffing, Storting/onttrekking begrotingsreserve) or
      inter-chapter transfers (Bijdrage aan (andere) begroting(shoofdstukken)) are still inside an "expenditure"
      figure.

   b. THE RECIPIENT REGISTER IS NOT A DECOMPOSITION. docs/PROBE-006 claims named recipients cannot be divided by
      chapter totals because chapters like XVI (VWS) would come out above 100%. Verify that claim from the data
      and check no page or finding still publishes a chapter-level "share of budget that reaches a named
      recipient".

   c. REACHABILITY. out/flow.json section A claims a share of expenditure sits under an instrument type for
      which a recipient is ever published. Recompute it. Check the year range 2016-2025 for a series that is
      stable and plausible (roughly 275bn-340bn of programme spending). If any year is an outlier by more than
      30% from its neighbours, that is a bug and I want it named.

   d. THE CLAIM JOIN. out/flow.json claim_join reports matched groups and how many agree within 2%. Recompute
      independently. Are the match rates plausible, or is the join matching on strings that mean different
      things? Name a false positive if you find one.

   e. ABSENT IS NOT ZERO. In the 2025 party tables, twelve parties show "not filed" (null) and PVV shows a
      disclosed 0,0. Verify both survive in out/view-data.json and out/index.html. A fix that nulls everything
      deletes a real disclosed zero, which is a finding in its own right.

   f. UNITS AND SCALE. Budget tables are EUR thousands (bedrag_k); party tables are EUR to the cent;
      out/index.html renders a chart. Find any place a value is divided or multiplied by 1000, any axis labelled
      with the wrong scale, and any place thousands and euros are compared without conversion.

   g. COUNTS STATE THEIR UNIT. Check that every count in the docs and on the page names what it counts (rows,
      distinct names, distinct people, years). Prior audits found "six received a gift" meaning six rows about
      four people across three years, and a loader field called `rows` that counted spellings.

   h. THE VERIFIER. scripts/verify_bindings.py claims N bound values. Read it. Does it actually parse the prose
      and fail when a sentence drifts, or does it compare artifacts to constants? Run it. Then run it with
      --canary. Then check whether any binding is anchored on a phrase that its own correction note also
      contains, which is a false pass.

4. WHAT YOU THINK IS MISSING. Two or three things this build does not do that a reader would reasonably expect,
   ranked by how much they damage the claims. Be specific about the file that would have to change.

FORMAT. Findings numbered, each with: severity (BLOCKER / MAJOR / MINOR), the exact file and line, what is
claimed, what the data actually says, and the smallest fix. Then a verdict line: SOUND or NOT SOUND, and the
count of blockers. Do not soften. Do not pad. If something is right, say it is right and move on.
