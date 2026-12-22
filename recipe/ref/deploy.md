# Deploy: names, config, publishing, funds

Read this when shipping.

## Name

`<slug>-<mon><dd>.paseo`, such as `reserved-dec18.paseo`: lowercase letters, digits and hyphens, at least 9 characters before the last two digits, and exactly two digits at the end (from the deploy tool's source). The site is served at `https://<label>.paseo.li`.

## `site.json`

| Field | Value |
|---|---|
| `name`, `displayName`, `description` | The `.paseo` name; the shown name; one line |
| `originality` | `{ "shape": "<id from docs/ideas.md>", "nearest": ["<label>", "<label>", "<label>"] }` |
| `bar` | `{ "depth": [...], "stack": [...], "capabilities": [...], "tie": { "level": 2, "sites": ["<label>"] } }`; `tie` is optional |

`depth` and `stack` ids are in `stack.md`. `capabilities` ids: `contract`, `signer`, `statement-store`, `bulletin`, `host-storage`, `notifications`, `encryption`, `personhood`, `username`, `open-site`, `chat`, `payments`, `pocket`, `contacts`, `trusted-products`, `theme`, `assets`. Claim only what the product will use: the pitch stage's check refuses an id that is not on this list. The build stage's exit check looks for each claim in the code, and needs `chat` plus two of `notifications`, `pocket`, `payments`, `contacts`, `username`, `trusted-products`.

## `polkadot-app-deploy.config.ts`

```ts
export default {
  domain: "<label>.paseo", displayName: "<Name>", description: "<one line>",
  icon: { path: "./icon.png", format: "png" }, // 256 by 256
  executables: [
    { kind: "app", path: "./dist", appVersion: [1, 0, 0] },
    { kind: "worker", path: "./dist-worker", appVersion: [1, 0, 0], entrypoint: "worker.js", includes: { chat: true, pocket: false } },
  ],
};
```

Same name and texts as `site.json`. Keep the double quotes and spacing in `domain: "<label>.paseo"`: the preview deploy matches that text. Each manifest record must fit 1024 bytes; the tool checks first. Set `base: "./"` in `vite.config.ts`.

## Ship

1. Deploy the contract first (`contracts.md`), then `git pull`.
2. Add the README row, the `ECOSYSTEM.md` row (contract address, views others can read, hash links, statement topics as `<slug>/v1/<purpose>/<id>`) and one idea under "Ideas for future ties". Remove ideas this site built.
3. Commit `package-lock.json`, never `node_modules`, `dist` or `dist-worker`. One-line commit messages.
4. Push the session's branch and start the deploy (`R` is set in `environment.md`):

```sh
gh api -X POST $R/actions/workflows/deploy.yml/dispatches \
  -f ref=<branch> -f 'inputs[app]=<app>'
```

5. Read the log for "Gateway answered HTTP 200". The workflow only warns on any other code after 20 tries, so a green run is not proof.
6. After each fix: raise `appVersion` on both executables, push, deploy again, look again. paseo.li first shows the cached version with a "New version available" banner: press Reload.
7. Merging into `main` waits for the owner's yes. A merge that touches `apps/**` deploys again by itself.

**Worker order:** the workflow publishes `dist-worker` to `worker.<label>.paseo`, then the page with its manifest. On a first deploy it registers the name first (proven in CI, Dec 2026). The manifest puts "Proceed in chat" in the app's menu: untested for our names, and it fails for a name a phone owns (from docs).

## Preview

Add `-f 'inputs[name]=<other-label>.paseo'` to publish the same app under another name while the live site stays. The preview has its own product account and chat room.

`https://<label>.paseo.li` is Polkadot's web host: it looks the name up and loads the product in a frame, which takes up to 45 seconds the first time. The product counts as running in the app there, so the bare address shows the visitor's own data, empty until they sign in. `https://<label>.paseo.li/#demo=<state>` shows a sample state: the host passes the hash on (seen 22 Dec 2026).

## Funds

The deploy tool's DotNS signer (`5DfhGyQdFobKM8NsWvEeAKk5EQQgYe9AydgJ7rMB6E1EqRzV`) needs at least 16.1 PAS free. If a deploy stops on that:

```sh
gh api -X POST $R/actions/workflows/dev-funds.yml/dispatches \
  -f ref=<branch> -f 'inputs[top_up]=20'
```

Leave `top_up` out to only see balances. At most 40, whole PAS.
