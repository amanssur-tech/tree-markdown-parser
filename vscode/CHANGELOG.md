# Changelog

## 0.1.3

### Fixed

- Fenced `tree` blocks copied from the `tree` command now render with the right hierarchy and labels in the Markdown preview: standard Unicode (`├──`/`└──`), non-breaking-space padding after `│`, compact (`├─`) and ASCII (`|--`/`` `-- ``) connector columns are measured as their own columns instead of the two-space indentation width.

## 0.1.2

### Fixed

- A file now stays a file in the Markdown preview when a different folder has the same name. Only the folder gets a collapsible control.
