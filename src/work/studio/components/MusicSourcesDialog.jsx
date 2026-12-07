import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Stack, Typography } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { MUSIC_SOURCES } from "../musicSources";

/** Royalty-free music sites. Each link opens in a new tab. */
export default function MusicSourcesDialog({ open, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" scroll="paper" aria-labelledby="music-sources-title">
      <DialogTitle id="music-sources-title">Royalty-free music</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3}>
          <Typography variant="body2" color="text.secondary">
            Check each track&apos;s license before using it, and keep a copy for work pages.
          </Typography>
          {MUSIC_SOURCES.map(({ group, sites }) => (
            <Box key={group}>
              <Typography variant="overline" color="primary.main" fontWeight={700} sx={{ letterSpacing: "0.08em" }}>
                {group}
              </Typography>
              <Stack spacing={1} sx={{ mt: 0.5 }}>
                {sites.map((site) => (
                  <Box key={site.name} sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: 1.5 }}>
                    <Link
                      href={site.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      underline="hover"
                      fontWeight={700}
                      sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}
                    >
                      {site.name}
                      <OpenInNewIcon sx={{ fontSize: 14 }} aria-hidden />
                    </Link>
                    <Typography variant="body2" sx={{ mt: 0.25 }}>
                      {site.goodFor}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.5, mt: 0.25 }}>
                      {site.watch}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Box>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
