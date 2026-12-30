# GitHub API Reference for PR Feedback

Use these commands for missing operations when permitted. In a hybrid T3 session with link and watch tools only, `gh` provides the live snapshot and posts replies. T3 still links the PR and handles all waiting. On wake, repeat the snapshot for the same PR and reconcile with the ledger. Outside T3, run one pass.

Examples use the authenticated GitHub host. Substitute the target repository and number throughout, including for forks.

## Identifying the PR and current head

```bash
# Omit the argument for current branch discovery. A full URL also works.
gh pr view {number} --json url,number,state,headRefName,headRefOid,author,reviewDecision,reviewRequests,mergeable,statusCheckRollup
gh pr checks {number} --repo {owner}/{repo} --required
```

Use the full URL for explicit targets and wakes. The PR URL identifies the base repository. `headRefOid` identifies the commit. A missing checks result may reflect permissions or a read error. Report unknowns separately from confirmed absence of required checks.

`gh pr checks --required` exits 1 with "no required checks reported" when it finds none. That is not a failed check. Run it again without `--required` to see every check. To confirm that the base branch requires none, read both sources. The second returns 404 when the branch has no protection, and also when the account may not read it:

```bash
gh api repos/{owner}/{repo}/rules/branches/{base}
gh api repos/{owner}/{repo}/branches/{base}/protection/required_status_checks
```

## Fetching Inline Review Comments

Inline comments are attached to specific lines in the diff.

```bash
gh api repos/{owner}/{repo}/pulls/{number}/comments --paginate
```

Response shape (array):

```json
[
  {
    "id": 1234567,
    "node_id": "PRR_kwDOABC123",
    "body": "This should handle the null case.",
    "path": "src/parser.ts",
    "line": 42,
    "original_line": 40,
    "diff_hunk": "@@ -38,6 +38,10 @@ function parse(input) {\n ...",
    "user": {
      "login": "reviewer1",
      "type": "User"
    },
    "created_at": "2025-01-15T10:30:00Z",
    "updated_at": "2025-01-15T10:30:00Z",
    "in_reply_to_id": null
  },
  {
    "id": 1234568,
    "node_id": "PRR_kwDOABC124",
    "body": "Good point, I'll fix that.",
    "path": "src/parser.ts",
    "line": 42,
    "user": {
      "login": "pr-author",
      "type": "User"
    },
    "created_at": "2025-01-15T11:00:00Z",
    "in_reply_to_id": 1234567
  }
]
```

Key fields:

- `in_reply_to_id` — non-null means this is a reply in a thread; group with the parent
- `user.type` — `"Bot"` for automated comments, `"User"` for humans
- `path` + `line` — the file and line the comment is attached to
- `diff_hunk` — surrounding diff context for understanding what code is being discussed

## Fetching Conversation Comments

General comments on the PR conversation tab (not attached to code lines).

```bash
gh api repos/{owner}/{repo}/issues/{number}/comments --paginate
```

Response shape (array):

```json
[
  {
    "id": 9876543,
    "body": "Overall this looks good, but please add error handling for the API timeout case.",
    "user": {
      "login": "reviewer2",
      "type": "User"
    },
    "created_at": "2025-01-15T14:00:00Z"
  }
]
```

Note: PR conversation comments use the **issues** endpoint, not the pulls endpoint.

## Fetching Review Summaries

Reviews with an overall verdict (`APPROVED`, `CHANGES_REQUESTED`, `COMMENTED`).

```bash
gh api repos/{owner}/{repo}/pulls/{number}/reviews --paginate
```

Example submitted review with feedback only in the body

```json
[
  {
    "id": 3456789,
    "user": { "login": "reviewer1" },
    "body": "Please handle empty input before parsing.",
    "state": "CHANGES_REQUESTED",
    "submitted_at": "2025-01-15T12:00:00Z",
    "commit_id": "abc1234"
  }
]
```

Compare submitted review IDs and existing replies with the ledger. An empty approval can inform status without adding a feedback item.

## Detecting the Operator Login

The account `gh` is authenticated as, which is the account replies are posted from:

```bash
gh api user --jq .login
# Output: "operator-login"
```

Exclude this login alongside the PR author when filtering feedback, so the skill never treats its own replies as new review comments.

## Reconciling a wake or manual rerun

Read all pages and compare stable IDs with prior replies and decisions. For example, a new reviewer reply in a resolved thread can require evidence even when the root comment is unchanged. On a manual rerun, rebuild earlier decisions from the operator's replies (Step 2e).

## Listing Review Threads With Resolution State

The REST comments endpoint does not expose whether a thread is resolved. Use GraphQL to list threads with their state and the IDs of their comments:

```bash
gh api graphql --paginate -f query='
  query($endCursor: String) {
    repository(owner: "{owner}", name: "{repo}") {
      pullRequest(number: {number}) {
        reviewThreads(first: 100, after: $endCursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id
            isResolved
            isOutdated
            comments(first: 1) {
              nodes { databaseId }
            }
          }
        }
      }
    }
  }
'
```

Match `comments.nodes[0].databaseId` to the root REST comment's `id`, then attach its replies via `in_reply_to_id`. The thread node's `id` is the GraphQL resolution target. Compare `user.login` and `created_at` in that chain to apply Step 2d's rule for resolved threads.

## Replying to Inline Review Comments

Reply directly in an existing review comment thread using the comment ID:

```bash
gh api repos/{owner}/{repo}/pulls/{number}/comments/{comment_id}/replies \
  -f body="Fixed in abc1234. Added null check and a test for the empty input case."
```

This posts a reply that appears in the same thread as the original inline comment. Use the `id` field from the original comment (the numeric ID, not `node_id`).

## Replying to Conversation-Level Comments

For comments on the PR conversation tab (fetched from the issues endpoint), reply by posting a new issue comment:

```bash
gh api repos/{owner}/{repo}/issues/{number}/comments \
  -f body="Addressed — see abc1234 for the fix and the new test coverage."
```

This appears as a new comment in the conversation tab. There is no threading for issue-level comments, so reference the original comment or reviewer to make it clear what you're responding to.

## Resolving Review Threads

Use the thread ID from the paginated thread list above. Recheck for intervening replies and confirm the thread is still open before resolution.

```bash
gh api graphql -f query='
  mutation {
    resolveReviewThread(input: {threadId: "PRRT_kwDOABC456"}) {
      thread {
        isResolved
      }
    }
  }
'
```

Response:

```json
{
  "data": {
    "resolveReviewThread": {
      "thread": {
        "isResolved": true
      }
    }
  }
}
```

### Batch resolution

To resolve multiple threads efficiently, you can combine mutations:

```bash
gh api graphql -f query='
  mutation {
    t1: resolveReviewThread(input: {threadId: "PRRT_id1"}) {
      thread { isResolved }
    }
    t2: resolveReviewThread(input: {threadId: "PRRT_id2"}) {
      thread { isResolved }
    }
    t3: resolveReviewThread(input: {threadId: "PRRT_id3"}) {
      thread { isResolved }
    }
  }
'
```

This resolves all threads in a single API call.

## Creating Issues

```bash
gh issue create --repo {owner}/{repo} \
  --title "Refactor: Extract factory for widget creation" \
  --body "From PR #42 review by @reviewer2:

> Consider using a factory pattern here to reduce coupling.

This was identified during code review but is out of scope for the current PR. Deferring to a dedicated refactor."
```

The command returns the issue URL on success.

## Pagination

`--paginate` applies to collection reads. Replies and mutations are individual writes.

## Filtering with jq

List inline comments by a specific reviewer before matching thread state:

```bash
gh api repos/{owner}/{repo}/pulls/{number}/comments --paginate \
  --jq '[.[] | select(.user.login == "reviewer1")]'
```

Get just the comment bodies and authors:

```bash
gh api repos/{owner}/{repo}/pulls/{number}/comments --paginate \
  --jq '.[] | {id: .id, body: .body, author: .user.login, path: .path, line: .line, reply_to: .in_reply_to_id}'
```
