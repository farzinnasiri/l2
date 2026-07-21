# YouTube transcript import from an end-user browser

Research date: 2026-07-21

## Conclusion

A reliable, zero-install implementation in a normal L2 web page is **not feasible**. The user's browser would use the user's public IP, but browser security prevents L2 from reading the cross-origin YouTube watch page that is needed to discover the video's caption tracks and their signed download URLs. `mode: "no-cors"` does not help because it returns an opaque response with no readable body. YouTube's supported IFrame Player API can display and reload captions, but it does not expose caption text or tracks.

The practical local-IP options are:

1. a browser extension with explicit YouTube host permission;
2. a local desktop/companion process that L2 calls on loopback; or
3. a manual fallback where the learner copies YouTube's visible transcript into L2.

Options 1 and 2 can technically work, but they still depend on undocumented YouTube endpoints. That creates breakage and policy risk. YouTube's developer policy says clients must not use undocumented APIs or technology other than YouTube API Services to retrieve API Data, and the general Terms prohibit automated access unless authorized or permitted by law. This is a product/legal decision, not just an engineering choice. [YouTube Developer Policies](https://developers.google.com/youtube/terms/developer-policies#i-additional-prohibitions), [YouTube Terms of Service](https://www.youtube.com/static?template=terms)

## Supplied-video test

Input:

`https://youtu.be/R9L9DQ0hrFc?si=VBTCJzig4KYKd_tC`

Result:

- Parsed video ID: `R9L9DQ0hrFc`
- Title: `Com'è Fatta una Lamborghini 🐂 Da 0 a una Macchina da €700,000`
- Channel: `Chapeau`
- Duration: 2,063 seconds
- Caption availability: one Italian (`it`) auto-generated track; translatable
- Transcript extraction from this machine's network: successful using `youtube-transcript-plus` 2.0.0; 1,105 timed segments and about 40,164 transcript characters

The same watch-page request executed from the L2 page at `http://localhost:3000` failed with browser `TypeError: Failed to fetch`. The `no-cors` variant returned an opaque response (`status: 0`, null body). This is the expected same-origin/CORS behavior: cross-origin reads are blocked unless the target server opts in. [MDN same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy), [MDN CORS guidance](https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/CORS)

This test confirms both sides of the constraint: the transcript exists and extraction works from a non-browser HTTP client on the user's network, while an ordinary frontend page cannot perform the discovery request.

## Why the official APIs do not solve arbitrary public-video imports

The documented YouTube Data API has `captions.list` and `captions.download`, but both require OAuth authorization. `captions.list` returns track metadata rather than caption text, and `captions.download` retrieves the track. The authorization requirement means these methods are for captions the authorized account has permission to manage; they are not a public transcript API for arbitrary videos. [Captions: list](https://developers.google.com/youtube/v3/docs/captions/list), [Captions: download](https://developers.google.com/youtube/v3/docs/captions/download)

YouTube officially tells viewers to use **Show transcript** for videos that have captions. This supports a safe manual fallback, but there is no documented browser API that returns that transcript to an embedding application. [YouTube Help: View video transcripts](https://support.google.com/youtube/answer/15930243?hl=en)

The IFrame Player API only exposes caption presentation controls such as font size and reload. It does not expose caption languages, cues, or transcript text. A parent page also cannot inspect the embedded YouTube DOM because the iframe is cross-origin. [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference), [MDN iframe scripting](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#scripting)

## URL parsing

Use the platform `URL` parser and an explicit host/path allowlist instead of a permissive extraction regex.

Accept:

- raw 11-character ID: `[A-Za-z0-9_-]{11}`
- `youtube.com/watch?v=VIDEO_ID` and recognized YouTube subdomains such as `www`, `m`, and `music`
- `youtu.be/VIDEO_ID`
- `youtube.com/embed/VIDEO_ID`
- `youtube.com/shorts/VIDEO_ID`
- `youtube.com/live/VIDEO_ID`

Ignore unrelated parameters such as the supplied `si`, plus `t`, `start`, `list`, and playlist parameters. Validate the extracted value again as exactly 11 allowed characters. Reject lookalike hosts and URLs that merely contain a YouTube-looking path.

The maintained `youtube-transcript-plus` test suite covers watch, short, embed, live, and Shorts forms. Its current regex is broader than L2 should use because it can find an 11-character token after generic path separators without first validating the host. [URL tests](https://github.com/ericmmartin/youtube-transcript-plus/blob/cbe1f40fc923a1896df883493045170cfd644dd5/src/__tests__/index.test.ts#L246-L279), [current parser regex](https://github.com/ericmmartin/youtube-transcript-plus/blob/cbe1f40fc923a1896df883493045170cfd644dd5/src/constants.ts#L1-L7)

## Library assessment

### `youtube-transcript-plus`

- Active release 2.0.0 from March 2026; TypeScript; Node.js 20+.
- Successfully extracted the supplied video's transcript in this test.
- Explicitly uses YouTube's **unofficial** API and warns it may break.
- Its pipeline fetches the watch page, calls Innertube, then downloads the transcript; it provides custom fetch hooks for proxies.
- Suitable for a local companion process or a technical prototype. It is not a drop-in solution for a normal browser page because its network pipeline is subject to CORS. [Repository and pipeline](https://github.com/ericmmartin/youtube-transcript-plus/tree/cbe1f40fc923a1896df883493045170cfd644dd5#custom-fetch-functions)

### `youtubei.js`

- Actively maintained and supports browser-compatible builds, but it is a client for YouTube's internal Innertube API.
- Its own browser example states that requests must be proxied to avoid CORS. A remote proxy defeats the user's-local-IP requirement; a local proxy is effectively the companion-process option. [Browser example](https://github.com/LuanRT/YouTube.js/blob/14825d7712e32b208830895701973a5a934a3522/examples/browser/README.md#L1-L21)

### `youtube-transcript-api` (Python)

- Mature and maintained, supports manual and generated captions, and documents YouTube IP blocking plus residential-proxy workarounds.
- Not a frontend library. It is viable only inside a local companion/desktop process for this architecture. [Repository](https://github.com/jdepoix/youtube-transcript-api)

There is no maintained library that can override the browser's same-origin policy from ordinary page JavaScript. A package being bundleable for browsers does not grant it network privileges.

## Architecture choices

### A. Ordinary web app only

Not reliable for automatic extraction. Offer a YouTube URL field to parse the video ID and show attribution/preview, then ask the learner to paste the transcript from YouTube's **Show transcript** panel. This is the only zero-install design that uses documented user-facing behavior.

### B. Optional browser extension

An extension service worker or extension page can make cross-origin requests when the user grants explicit YouTube host permission. Chrome's documentation distinguishes this from content-script requests, which remain subject to the page's same-origin policy. The extension can return normalized transcript data to L2, which can then submit it through the existing reading pipeline. [Chrome cross-origin extension requests](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests), [Chrome host permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions#host-permissions)

This uses the user's network IP and is the closest match to the proposed behavior, but adds installation, permissions, browser support, update, and review obligations. It does not remove YouTube policy risk.

### C. Local companion process or desktop wrapper

Run `youtube-transcript-plus` or `youtube-transcript-api` locally and expose a narrowly scoped loopback endpoint. This also uses the user's IP and avoids browser-to-YouTube CORS because the local process performs the YouTube requests. It adds installation, lifecycle, local-network permission, signing, and support complexity. It does not remove YouTube policy risk.

### D. Server/proxy or hosted transcript API

Technically straightforward, but contrary to the stated constraint: requests originate from datacenter/proxy IPs and are prone to blocking and rate limits. Third-party hosted transcript APIs also expose learner URLs/content to another processor and add availability and privacy dependencies.

## Recommendation

Do not implement automatic YouTube transcript extraction directly inside the Add Reading frontend; it will be brittle or simply fail in production browsers.

For the current rapidly changing product, add a **YouTube transcript paste** import mode first: validate and retain the canonical YouTube URL/video ID, clearly attribute the source, link the learner to YouTube's Show transcript action, accept pasted text, normalize it locally, then send the text into the existing reading pipeline. Keep the backend contract source-neutral.

Only pursue automatic extraction after choosing one of these explicit product commitments:

- ship and support an optional browser extension; or
- ship and support a local companion/desktop application.

Before either commitment, obtain legal review of automated extraction, storage, creator rights, attribution, deletion, and YouTube terms. This document is technical research, not legal advice.
