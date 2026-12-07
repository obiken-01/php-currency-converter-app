/**
 * Royalty-free music sites, shown in Studio's "Free music" dialog.
 * Terms change: each note says what to check, not a promise.
 */
export const MUSIC_SOURCES = [
  {
    group: "Free",
    sites: [
      { name: "Free To Use", url: "https://freetouse.com/music", goodFor: "Lo-fi and vlog-style tracks", watch: "Free use needs a credit line in the caption" },
      { name: "Pixabay Music", url: "https://pixabay.com/music/", goodFor: "Large library, no sign-up to listen, no credit needed", watch: "A few tracks are in Content ID and can still get a claim" },
      { name: "YouTube Audio Library", url: "https://studio.youtube.com/channel/UC/music", goodFor: "Clearly labelled, safe tracks", watch: "Some need credit; made for YouTube, so check terms for Facebook/Instagram" },
      { name: "Uppbeat", url: "https://uppbeat.io/", goodFor: "Upbeat, trendy tracks that suit Reels", watch: "Free plan limits downloads and needs credit" },
      { name: "Free Music Archive", url: "https://freemusicarchive.org/", goodFor: "Variety, indie artists", watch: "License differs per track; skip NonCommercial ones for work pages" },
      { name: "Incompetech", url: "https://incompetech.com/music/royalty-free/music.html", goodFor: "Classic background music", watch: "Credit required" },
      { name: "Bensound", url: "https://www.bensound.com/", goodFor: "Clean corporate and acoustic tracks", watch: "Free use needs credit; some tracks are paid only" },
      { name: "Facebook Sound Collection", url: "https://www.facebook.com/sound/collection/", goodFor: "Meta's own library, safest for Facebook and Instagram", watch: "Smaller selection" },
    ],
  },
  {
    group: "Paid",
    sites: [
      { name: "Epidemic Sound", url: "https://www.epidemicsound.com/", goodFor: "Big library, cleared for all social media, no credit", watch: "Subscription" },
      { name: "Artlist", url: "https://artlist.io/", goodFor: "High-quality music, unlimited use", watch: "Yearly plan" },
      { name: "Musicbed", url: "https://www.musicbed.com/", goodFor: "Premium cinematic tracks", watch: "Higher price" },
      { name: "Soundstripe", url: "https://www.soundstripe.com/", goodFor: "Unlimited plan for video creators", watch: "Subscription" },
    ],
  },
];
