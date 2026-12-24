# 0020. Connecting GitHub accounts from Settings

- Status: Accepted
- Date: 2026-12-24

## Context

0018 binds GitHub App installations to tenants, and listing, cloning and publishing check the binding.
The only way to make one was `tenant.ts bind` on the server. Someone who installed the App from
Settings came back to an empty repo list, no private clones and a Create PR that failed, with nothing
saying why. One installation removed on GitHub also failed the repo list for every other one.

## Decision

**Connect GitHub** in Settings links an account in one approval.

- The web app starts GitHub's web application flow with a random `state` and PKCE, both held in a
  short-lived httpOnly cookie. An approval works once, in the browser that asked for it.
- The API trades the code for a user token, asks GitHub who the person is and which installations
  they can reach, links the ones **on their own account**, and revokes the token. It is never stored.
- If the App isn't installed yet, they are sent to install it. GitHub returns them to `/github/setup`,
  which starts a second approval. The `installation_id` in that URL can be forged, so it is ignored.
- An installation belongs to one tenant. Approving it from another is refused.
- Settings asks GitHub for each account's state. Only active ones are asked for repositories, so a
  removed or suspended account shows as such and the rest keep working.

## Alternatives considered

**Trust the `installation_id` GitHub sends back.** No client secret and no second step, but ids are
small integers, so anyone could link someone else's installation and read their private repositories.

**Link everything `GET /user/installations` returns.** That includes organizations where the person is
only a member, which would let any member hand the organization's App access to a tenant.

**GitHub sign-in in place of the password.** This flow is the groundwork for it, but it only pays off
with more than one user.

## Consequences

- The App needs a callback URL, a setup URL and a client secret. Without the secret, Settings says
  connecting is off and `tenant.ts bind` still works.
- Organizations can't be connected from Settings yet. That needs an admin check, and another App
  permission. They can still be bound by hand.
- Disconnecting removes Tarebox's link and leaves the App installed on GitHub.
- Pull requests are still authored by the App, since no user token is kept.
