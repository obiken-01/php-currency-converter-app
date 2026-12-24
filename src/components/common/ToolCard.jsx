import { Card, CardContent, Stack, Typography } from "@mui/material";

/** The frame every everyday tool shares: a title bar, an optional action, then the content. */
export default function ToolCard({ title, action, children }) {
  return (
    <Card elevation={0} sx={{ maxWidth: 720, mx: "auto", mt: { xs: 2, sm: 4 } }}>
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{ px: { xs: 2, sm: 3 }, py: 1.25, borderBottom: "1px solid", borderColor: "divider" }}
      >
        <Typography
          component="h1"
          variant="overline"
          color="primary.main"
          fontWeight={700}
          sx={{ letterSpacing: "0.08em", flexGrow: 1 }}
        >
          {title}
        </Typography>
        {action}
      </Stack>
      <CardContent sx={{ px: { xs: 2, sm: 3 } }}>
        <Stack spacing={2.5}>{children}</Stack>
      </CardContent>
    </Card>
  );
}
