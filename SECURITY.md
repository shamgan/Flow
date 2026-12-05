# Security Policy

## Reporting a vulnerability

Please do **not** open a public issue for security problems.

Report vulnerabilities privately through GitHub:
**Security → Report a vulnerability** (Private vulnerability reporting).

If private reporting is not available, open an issue titled **"Security contact request"**
with **no details** about the problem, and we will reply with a private channel.

We aim to acknowledge reports within 7 days.

## Supported versions

Only the latest version on the `main` branch receives security fixes.

## Publishing content for others (shared by link)

Everything in this repository is **public**: anyone can find and read it, not only people who have the link.
A link that is "only sent to some people" is not access control.

Before publishing anything:

- **No secrets in pages or code.** API keys, tokens and passwords in HTML/JS are visible to every visitor.
  Keys that must be used from a page need a server-side proxy, never the browser.
- **No personal data** (names, phone numbers, emails, IDs) of people who did not agree to publish it.
- **External links and scripts** only from trusted sources, loaded over `https://`.
- Start new pages from `templates/page.html`, which sets a strict Content-Security-Policy,
  `noindex` (search engines will not list the page) and a privacy-preserving referrer policy.
- `robots.txt` asks search engines not to index the site. This reduces discovery, it does not make content private.
- Content that must really stay private does not belong here: use a private repository or a service with login.
