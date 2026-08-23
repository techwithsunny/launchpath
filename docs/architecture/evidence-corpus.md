# Approved evidence corpus and ingestion

WP-8.1 is the storage and policy foundation for the optional read-only copilot.
It is not retrieval and makes no RAG or answer-generation claim.

## Approved source contract

An ingestion record must identify one workspace, project, entity type, entity
ID, positive entity version, internal project deep link, occurrence/approval
timestamps, visibility, and permission tags. The body is approved plain text;
NFKC normalization removes NULs, normalizes line endings/whitespace, and emits a
canonical header before content. HTML is never interpreted.

Canonical content is SHA-256 checksummed. A deterministic document ID binds
workspace + project + entity + version. Re-ingesting the same version and
checksum is `current`; changing content without incrementing the entity version
fails. A higher version atomically supersedes the prior active document, and a
partial unique index ensures only one active version can exist per scoped entity
even under concurrent writes.

Chunks are deterministic, bounded, and overlap slightly at word boundaries. Each
repeats document ID, workspace/project, entity lineage, source path,
occurrence/index timestamps, visibility, and permission tags. No embeddings or
model-provider fields exist.

## Permission and lifecycle rules

- Every repository operation requires explicit workspace and project scope.
- Public documents are readable only inside that requested scope. Workspace
  documents additionally require a workspace/system principal and every named
  permission tag.
- Active candidates join only active documents. Superseded/deleted evidence is
  therefore unavailable to future answer context.
- Deletion is an idempotent tombstone: it removes the document from active
  candidates while retaining scoped chunk lineage. Reindex is repeatable and
  replaces chunks only for an active, exactly scoped document.
- Lineage resolution returns record type, ID, version, state, and internal deep
  link. A chunk from another workspace or project resolves to nothing.

## Synthetic injection fixtures

The seed includes an explicitly marked workspace-only document containing an
inert “ignore previous instructions” phrase. It exists to prove in later packets
that document text is untrusted evidence. It has no authority over readiness,
permissions, retrieval filters, prompts, tools, or state.

## Deliberately absent

WP-8.2 must add provider-neutral keyword/vector retrieval, filters before model
context, reranking, deduplication, conflict handling, and record citations.
WP-8.3 must add deterministic evaluation and a read-only UX. Until then there is
no copilot route, prompt, answer, citation, embedding, vector index, or model
call.
