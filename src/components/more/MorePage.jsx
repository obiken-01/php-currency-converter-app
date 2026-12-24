import { List, ListItemButton, ListItemIcon, ListItemText } from "@mui/material";
import { Link } from "react-router-dom";
import ToolCard from "../common/ToolCard";
import { MORE_TOOLS } from "./moreTools";

export default function MorePage() {
  return (
    <ToolCard title="More tools">
      <List disablePadding>
        {MORE_TOOLS.map((tool) => (
          <ListItemButton
            key={tool.path}
            component={Link}
            to={tool.path}
            divider
            sx={{ px: 1, py: 1.25, "&:last-of-type": { borderBottom: "none" } }}
          >
            <ListItemIcon sx={{ minWidth: 44, color: "primary.main" }}>{tool.icon}</ListItemIcon>
            <ListItemText
              primary={tool.label}
              secondary={tool.hint}
              slotProps={{ primary: { fontWeight: 700 } }}
            />
          </ListItemButton>
        ))}
      </List>
    </ToolCard>
  );
}
