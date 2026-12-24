import { Button, Paper, Stack, Typography } from "@mui/material";
import { Link } from "react-router-dom";
import { tui } from "../../theme/tuiTheme";

/** One tile on the home page: a title, a link to the whole tool, then the content. */
export default function HomeTile({ title, to, linkText = "Open", wide = false, full = false, children }) {
  return (
    <Paper
      component="section"
      variant="outlined"
      sx={{
        borderColor: tui.borderStrong,
        flex: full ? "1 1 100%" : wide ? "2 1 560px" : "1 1 340px",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ pl: 2, pr: 0.5, borderBottom: "1px solid", borderColor: "divider" }}
      >
        <Typography
          component="h2"
          color="primary.main"
          sx={{ fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}
        >
          {title}
        </Typography>
        <Button
          component={Link}
          to={to}
          color="inherit"
          aria-label={`${linkText}: ${title}`}
          sx={{ minHeight: 44, color: "text.secondary", fontSize: "0.75rem", fontWeight: 400 }}
        >
          {linkText}
        </Button>
      </Stack>
      <Stack spacing={1.5} sx={{ p: 2, flexGrow: 1 }}>{children}</Stack>
    </Paper>
  );
}
