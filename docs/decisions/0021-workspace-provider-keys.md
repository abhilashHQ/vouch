# 0021. Models and API keys picked by the workspace

- Status: Accepted
- Date: 2026-12-25

## Context

The model was a setting on the server. Changing it, or the reasoning level, meant editing the
environment, and an API model needed the operator's key. People should pick the model for each message
and be able to bring their own key. A key is worth money, and the app runs commands written by a
model, so where the key can be read matters.

## Decision

**The model, reasoning level, speed and limits are picked per message** in the composer and stored
with the turn.

- Models come from the provider: whoever holds a login or a key lists what it can use and publishes the
  list to `model_catalog`. The worker does it for ChatGPT, the gateway for its lanes. Nothing in the
  menu is hardcoded, and the API refuses a level the model doesn't have.
- `effort` is one scale across providers. Each adapter turns it into that provider's parameter, and
  higher levels get a larger output cap and a longer timeout.
- OpenAI runs on the Responses API, which carries reasoning from one step of a turn to the next.

**A workspace can save one key per provider in Settings.**

- The key is tried against the provider before it is saved, and that call also lists its models.
- It is encrypted with AES-256-GCM under `KEY_ENCRYPTION_SECRET` and bound to its tenant and provider,
  so a row copied to another tenant can't be opened. The API returns the last four characters only.
- With a gateway, the API seals keys and the gateway opens them. The worker gets no secret, so it can't
  open one, and neither can anything that escapes a sandbox. Without a gateway, in local development,
  the worker opens them itself.
- The gateway gives each saved key its own lane, so one workspace's rate limit doesn't slow another. A
  lane is dropped after ten idle minutes. Replacing a key starts a new one.
- A workspace's own key wins over the deployment's. A call on it never fails over to the deployment's
  keys, isn't counted against the daily budget, and is recorded with no cost, since the provider bills
  the workspace.

## Alternatives considered

**Keep the key in the browser and send it with each message.** Nothing to store, but turns run in the
background and are retried, so it would have to be stored anyway, and in the queue as well.

**A cloud key service (KMS).** The secret would never sit in an environment variable, but it ties the
app to one cloud and adds a call to every lookup. `keyBox` is the only place that would change.

**Hand the key to the worker with the turn.** Simpler than own lanes, but it puts keys on the one
machine that runs untrusted code.

## Consequences

- Losing or changing `KEY_ENCRYPTION_SECRET` makes saved keys unreadable. They have to be added again.
  There is no rotation yet.
- The API holds the same secret, so someone who takes over the API can open keys. Sealing with a public
  key would close that.
- The key is looked up on every call, which is one indexed read, and a removed key stops at once.
- With several gateway replicas each gets a share of `OWN_KEY_CEILING`, as with other lanes.
- A saved key's model list is taken when it is saved. New models appear after the key is replaced.
