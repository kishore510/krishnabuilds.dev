# Kathalu on YouTube

How Kathalu's videos go on YouTube: the channel's rules, how to grow it, and
the plan for uploading straight from the pipeline. Agreed with the owner on
2026-12-17.

## Channel rules

- **Who it is for:** families and adults who enjoy Telugu stories, not only
  children. Titles, descriptions and thumbnails speak to that audience.
- **Made for kids: off.** The owner wants comments and to hear from viewers.
  That is only right while the videos are for a general audience, so keep
  them that way: YouTube can switch the setting back itself, and the creator
  carries the legal risk of a wrong setting (COPPA).
- **No captions in the picture.** YouTube captions the video itself, and
  fixed on-screen text is annoying. `pnpm story video` writes an `.srt` to
  upload as captions instead (`--captions` burns them in, only if asked).
- **Visibility: unlisted**, unless the owner says otherwise.
- **Two videos a story:** the long one, and the vertical Short under a
  minute.

## Growing the channel

- **Own the niche.** Telugu stories told aloud with painted pictures, for
  families, are not well covered on YouTube. Be the channel for them.
- **Shorts bring people in.** Every story has a Short: say "full story on the
  channel" in it and link the long video.
- **A steady rhythm**, such as a new story every Sunday, brings people back
  better than bursts.
- **Series and playlists.** Panchatantra and Chillu Kunda give a reason to
  subscribe for the next part; give each series its own playlist.
- **Titles in both languages**, Telugu then English, with plain words people
  search for ("Telugu Kathalu", "Panchatantra in Telugu").
- **Answer the early comments.** That is how the first hundred viewers stay.
- **Cross-promote** from the owner's other channels with a community post or
  end screen, even though their audience differs.

## Uploading from the pipeline (planned, not built)

A `pnpm story upload <id>` step, run after `pnpm story video <id>` and only
on the owner's yes for each upload. It would send the long video and the
Short with the YouTube Data API v3 (`videos.insert`), with:

- title (Telugu and English; the Short adds `#Shorts`), description
  (summary, moral, link to the story on kathalu.krishnabuilds.dev,
  hashtags) and tags (themes, place), all from the story's draft;
- `selfDeclaredMadeForKids: false`, Telugu as the language, unlisted;
- the `.srt` as Telugu captions (`captions.insert`);
- the cover painting at 1280x720 as the thumbnail (`thumbnails.set`), once
  the channel is verified.

It prints both links to add to the draft as `youtube:`. The API is free: an
upload uses about 1,600 of the 10,000 daily quota units and a caption track
about 400, so a story's two videos fit easily.

### Things to know

- **Private until audited.** Google keeps every upload from an unaudited API
  project private. Until the project passes the YouTube API compliance audit
  (a free form in Google Cloud; it takes days to weeks), the step uploads as
  private and the owner switches each video to unlisted in YouTube Studio.
  Apply for the audit at the start.
- **Channel verification** (ID or selfie video) is not needed to upload. It
  is needed for custom thumbnails and videos over 15 minutes.

### One-time setup (the owner, in any browser; a phone works)

1. In Google Cloud Console, create a project and enable the **YouTube Data
   API v3**.
2. Set up the **OAuth consent screen** (External), add the owner's Google
   account, and set its publishing status to **In production**. In Testing,
   refresh tokens expire after 7 days. An unverified app is fine for the
   owner's own use: Google shows a warning on sign-in; choose Advanced, then
   continue.
3. Create an **OAuth client** of type **Web application**, with
   `https://developers.google.com/oauthplayground` as an authorised redirect
   URI.
4. In the **OAuth Playground** (developers.google.com/oauthplayground): in
   its settings, tick "Use your own OAuth credentials" and enter the client
   ID and secret; authorise the scope
   `https://www.googleapis.com/auth/youtube.upload` with the channel's
   account; then exchange the code for tokens and copy the **refresh token**.
5. In the krishnabuilds.dev cloud environment's settings (environment menu,
   then Edit), add `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` and
   `YOUTUBE_REFRESH_TOKEN`, as `GEMINI_API_KEY` is. A new session picks them
   up.
6. Apply for the YouTube API compliance audit.

Never paste these values into a chat, and never commit them: this repo is
public. A session never enters them in the environment either; the owner
does.

If a session cannot reach `oauth2.googleapis.com` or
`www.googleapis.com`, it proposes allowing them through the environment's
approval prompt.

An alternative to the Playground is Google's device sign-in (a script shows
a code; the owner enters it at google.com/device). It needs a "TVs and
Limited Input devices" client and only offers the broader `youtube` scope,
so the Playground is preferred.
