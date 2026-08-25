# LaunchPath interview demo script

This route takes about seven minutes and uses only the shipped fictional demo.
Keep the browser at `/about` before the conversation begins.

## 1. Frame the product — 45 seconds

Open **About this build** and state the thesis: implementation teams do not need
another status field; they need evidence connected to deterministic release
policy. Point to the direct demo, guided route, and GitHub links.

## 2. Show a healthy implementation room — 60 seconds

Open Juniper Metrics from `/projects`. Establish the objective, owner, phase,
target date, and 91 readiness result. Explain that the result is a summary of
versioned evidence, not an editable opinion.

## 3. Trace one requirement — 75 seconds

Open **Discovery**. Follow a confirmed questionnaire response into its owned,
testable requirement. Mention that prior versions remain visible, so a changed
answer cannot silently rewrite delivery history.

## 4. Separate calculation from approval — 75 seconds

Open **Data migration → Reconciliation**. Show counts, mismatch disposition,
preview approval, and the linked evidence. Explain why “47,000 rows processed”
would be an unsafe success claim without bounded reconciliation proof.

## 5. Demonstrate the critical gate — 90 seconds

Open Northstar Freight. Contrast the raw weighted result of 81 with four active
gates and the final 59. Point to missing IDs, the failed webhook contract, the
open S1 defect, incomplete sign-off, and West training at 54%. Open **Activity**
to close on the bounded source records.

## 6. Safely change an outcome — 75 seconds

Open `/sandbox`, clone Juniper, and fail the UAT outcome. Show readiness move
from 91 to 59, the revision increment, and the new trace event. Reset the copy,
then delete it. Call out the visible 24-hour expiry and canonical-seed boundary.

## 7. Close on engineering judgement — 60 seconds

Return to `/about`. Use the architecture and trade-off sections to explain pure
domain policy, scoped persistence, bounded fixtures, test gates, privacy, and
honest limitations. End on the deployment commit and GitHub Actions links.

## Useful reviewer questions

- **Why no AI readiness score?** Readiness changes release state, so its policy
  must be deterministic, versioned, and independently testable. A future copilot
  remains read-only and evidence-citing.
- **Why two seeds?** Juniper proves the full trace in a controlled rollout;
  Northstar proves that a healthy average cannot cancel release-critical gates.
- **How is public editing safe?** The browser holds only an opaque HTTP-only
  token. The server stores its digest, scopes every mutation to that session,
  rate-limits creation, and removes expired rows plus linked objects.
- **What is not shipped?** Authenticated workspaces, general editing, public
  sandbox uploads, hosted object storage, durable hosted telemetry, and the
  optional copilot beyond its WP-8.1 corpus foundation.
