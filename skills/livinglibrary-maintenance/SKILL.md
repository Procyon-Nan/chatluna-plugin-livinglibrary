---
name: livinglibrary-maintenance
description: Read before creating, editing, moving, or deleting LivingLibrary knowledge collections and Markdown documents.
---

Use `living_library_read` when you know the collection or document. Otherwise use `living_library_search` to find related material, then read the relevant passages in context before writing.

- Skip facts already covered. Add new details to the relevant passage. When sources disagree, check their evidence and scope before changing a claim. Preserve unresolved uncertainty.
- Follow the collection's language and directory structure. Use descriptive filenames and first- or second-level headings so readers can find the material by its subject.
- Use `living_library_write` with the exact collection name. For file operations, use plain paths relative to the collection root. Create a document at its intended path to create its parent directories.
- Use `append` for a new passage and `replace` for a single exact match. Include enough surrounding text to identify it uniquely. Read the passage again if it changed.
- Before moving or deleting an entry, consult the collection index and check the exact path. Deleting a directory removes its contents. Deleting a collection removes all its documents. LivingLibrary updates the index automatically.
