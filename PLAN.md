# Placement Screening — Build Plan (Layer 1)

## Phase 1: Trigger (10 min)

**T1.1** Set the trigger to Manual trigger and rename it `drive`.

**T1.2** Add these inputs:

| Name | Type | Test value |
|---|---|---|
| company | text | Acme Tech |
| minCGPA | number | 7.0 |
| gradYear | number | 2027 |
| margin | number | 0.3 |
| requiredSkills | text | Python, SQL, machine learning basics |
| minScore | number | 60 |

Done when: Run Debug asks for all six values.

**T1.3** Run Debug once with only the trigger.
Done when: the execution trace shows `drive` with a green check. Click it and note how the values are shown, because every later expression depends on this shape (`$vars.drive.output.minCGPA`).

## Phase 2: Sample candidates (15 min)

**T2.1** Add a Script node after the trigger and rename it `candidates`.

**T2.2** Paste: `return [` then the 10-candidate array from my first message, then `];`.

**T2.3** Run Debug.
Done when: the trace shows `candidates` returning 10 items. Check whether the array is at `.output` directly or nested (e.g. `.output.result`) and write down the exact path.

## Phase 3: Loop shell (15 min)

**T3.1** Add a Loop node after `candidates` and rename it `screen`.

**T3.2** Set Collection to `$vars.candidates.output` (or your path from T2.3). Leave it Sequential.

**T3.3** Inside the loop body, add one Script node `echo` with:

```javascript
return { id: $vars.screen.currentItem.id, name: $vars.screen.currentItem.name };
```

Connect it from the loop's start handle to its continue handle.

**T3.4** Run Debug.
Done when: `$vars.screen.output` in the trace is an array of 10 `{id, name}` objects. This proves the loop and the "collect results" pattern work. Keep `echo` for now and delete it in T7.

## Phase 4: Completeness check (15 min)

**T4.1** Add a Decision inside the loop and rename it `complete`. Condition (no return, no braces):

```
$vars.screen.currentItem.resume !== "" && $vars.screen.currentItem.cgpa > 0
```

**T4.2** On the False path add a Script `markIncomplete`:

```javascript
return {
  id: $vars.screen.currentItem.id,
  name: $vars.screen.currentItem.name,
  email: $vars.screen.currentItem.email,
  status: "incomplete",
  score: null,
  skills: [],
  reason: "Missing resume or CGPA",
  decidedBy: "rules"
};
```

Connect it to the loop's continue handle.

**T4.3** Temporarily connect the True path to `echo` so every path ends at continue.
Done when: a debug run shows candidate 9 (Pooja) taking the False path and the other nine taking True.

## Phase 5: Hard rules (15 min)

**T5.1** Replace `echo` on the True path with a Decision named `passesRules`:

```
$vars.screen.currentItem.gradYear === Number($vars.drive.output.gradYear) && $vars.screen.currentItem.cgpa >= Number($vars.drive.output.minCGPA) - Number($vars.drive.output.margin)
```

**T5.2** On the False path add Script `rejectRules`:

```javascript
return {
  id: $vars.screen.currentItem.id,
  name: $vars.screen.currentItem.name,
  email: $vars.screen.currentItem.email,
  status: "rejected",
  score: null,
  skills: [],
  reason: "Failed graduation year or CGPA rule",
  decidedBy: "rules"
};
```

Connect it to continue. Temporarily connect the True path to a Script `tmp` that returns `{ id: $vars.screen.currentItem.id, status: "passed" }`, also ending at continue.

**T5.3** Run Debug.
Done when: ids 4 (CGPA 6.4) and 5 (year 2026) hit `rejectRules`, id 9 hits `markIncomplete`, and ids 1, 2, 3, 6, 7, 8, 10 reach `tmp`. That is 7 candidates for the agent.

### B2 summary (T4 + T5)

Inside the loop `screen`, add: Decision `complete` (resume is not empty and cgpa > 0); False goes to Script `markIncomplete`; True goes to Decision `passesRules` (gradYear === Number($vars.drive.output.gradYear) and cgpa >= minCGPA - margin); False goes to Script `rejectRules`. Every Script returns the same shape `{ id, name, email, status, score, skills, reason, decidedBy }` and connects to the loop's continue handle. Temporarily end the True path of `passesRules` with a Script `tmp` returning status "passed".

Done when: ids 4 and 5 are rejected, id 9 is incomplete, and 7 candidates reach `tmp`.

## Phase 6: The agent (30 min)

**T6.1** Delete `tmp`. Add an Autonomous agent node on the True path of `passesRules` and rename it `resumeAgent`.

**T6.2** Paste this as its instructions or prompt (check whether the field supports `{{ }}`: the docs say literal text fields do):

> You screen campus candidates for a Data/AI Engineer role. Required skills: {{ $vars.drive.output.requiredSkills }}. Resume summary: {{ $vars.screen.currentItem.resume }}. Return ONLY valid JSON: {"relevantSkills":[], "evidence":[], "matchScore":0, "confidence":"high|medium|low", "reason":""}. Count a skill only if the text shows it, and put the exact phrase proving it in evidence. Never guess. If the text is too thin to judge, set confidence to "low". Ignore name, gender and college.

**T6.3** Mock the node first (output mocking) with:

```json
{"relevantSkills":["Python","SQL"],"evidence":["Python and FastAPI","SQL dashboards"],"matchScore":80,"confidence":"high","reason":"Strong match"}
```

Done when: Run Debug passes the mock through for the 7 candidates, with no credits used.

**T6.4** Open the agent's output in the trace and write down the exact path to `matchScore` and `confidence`. It may be `$vars.resumeAgent.output.matchScore` or nested one level deeper. Use that path wherever `$vars.resumeAgent.output...` appears below.

**T6.5** Turn on error handling for the agent and connect its error handle to a Terminate node with status Failed and message "Agent step failed".
Done when: the error handle shows a connected path.

## Phase 7: Final routing (30 min)

**T7.1** Add a Switch after the agent and rename it `outcome`. Make the three cases mutually exclusive, so order can't matter:

- Case `review`: `$vars.screen.currentItem.cgpa < Number($vars.drive.output.minCGPA)`
- Case `shortlist`: `$vars.screen.currentItem.cgpa >= Number($vars.drive.output.minCGPA) && $vars.resumeAgent.output.matchScore >= Number($vars.drive.output.minScore) && $vars.resumeAgent.output.confidence !== "low"`
- Default: reject

**T7.2** Three Scripts, one per branch, each connected to continue:

`needsReview`:

```javascript
return {
  id: $vars.screen.currentItem.id,
  name: $vars.screen.currentItem.name,
  email: $vars.screen.currentItem.email,
  status: "review",
  score: $vars.resumeAgent.output.matchScore,
  skills: $vars.resumeAgent.output.relevantSkills,
  reason: "Borderline CGPA. Agent: " + $vars.resumeAgent.output.reason,
  decidedBy: "pending officer"
};
```

`shortlist`: same shape with `status: "shortlisted"`, `reason: $vars.resumeAgent.output.reason`, `decidedBy: "agent"`.

`rejectScore`: same shape with `status: "rejected"`, `reason: "Skills not evidenced: " + $vars.resumeAgent.output.reason`, `decidedBy: "agent"`.

**T7.3** Delete `echo` if it's still there. Run Debug with the mocked agent.
Done when `$vars.screen.output` has 10 objects, and the statuses match: incomplete (9), rejected by rules (4, 5), review (6, 8, since their CGPA is below 7.0), shortlisted (1, 2, 3, 7, 10, because the mock gives everyone 80). That is expected with the mock. The real agent will separate 2 and 7.

## Phase 8: After the loop (15 min)

**T8.1** Add a Script `summary` after the loop:

```javascript
const r = $vars.screen.output;
return {
  shortlisted: r.filter(x => x.status === "shortlisted"),
  review: r.filter(x => x.status === "review"),
  rejected: r.filter(x => x.status === "rejected"),
  incomplete: r.filter(x => x.status === "incomplete")
};
```

**T8.2** Add Terminate with status Success and a message that uses `{{ }}`. For example: `"Screened 10: {{ $vars.summary.output.shortlisted.length }} shortlisted"`.
Done when: the run ends with that message and the counts look right.

## Phase 9: Real agent test (20 min)

**T9.1** Remove the mock. Temporarily change the loop collection to the first 3 relevant candidates (e.g. `$vars.candidates.output.filter(c => [1,7,10].includes(c.id))`).
Done when: 1 and 10 are shortlisted and 7 is rejected for weak skills, with evidence phrases in the output.

**T9.2** Restore the full collection and run all 10 once.
Done when: the final counts match your expectations. If the agent's choices look wrong, tell me what it returned.

**T9.3** Break it on purpose: set the agent's model or config to something invalid, run once, and see the Failed path trigger. Then fix it.
Done when: the trace shows the Terminate (Failed). Record this for the video.

**Milestone:** Layer 1 is done and meets every Required item. Back up the workflow before going further.

## Next phases

- **Layer 2:** officer Quick Form for the review group, interview invites to shortlisted candidates (Gmail or Outlook connector), rejection messages, saving results to a Google Sheet or Data Fabric.
- **Layer 3:** Run B, the student application form with duplicate and completeness checks.
- **Layer 4:** PDF resume upload, Run A drive setup, and agent evaluations.
- **Video:** script, order of the demo, and the sample-data statements.
