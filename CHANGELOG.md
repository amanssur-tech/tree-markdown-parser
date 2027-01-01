# Changelog

## 0.1.1

### Fixed

- Fenced `tree` blocks copied from the `tree` command now keep their hierarchy and labels. Graphical connectors are measured by their own column width — standard Unicode (`├──`/`└──`), non-breaking-space padding after `│`, compact (`├─`) and ASCII (`|--`/`` `-- ``) — instead of the two-space indentation width; plain space and tab indentation is unchanged.
