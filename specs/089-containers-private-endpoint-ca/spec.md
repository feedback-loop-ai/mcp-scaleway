# Regional private endpoint CA

**Story** #89 in epic #85 · **Priority** P1 · **Date** 2026-12-27

A platform operator needs the regional certificate authority file to prepare HTTPS clients for private Serverless Containers endpoints. The operator chooses where to store and trust the file.

## Acceptance scenarios

- Given access to the region, a read with only a region or empty parameters returns the CA file for the selected or configured region. Decoding the result reproduces every byte and retains the original name and media type.
- Given a restricted toolset, the operator can discover and execute the read only when allowed. An IAM denial returns a sanitized permission error.
- Given missing, empty or malformed file data, the client receives an error without a partial result. Retrieval performs one GET and leaves trust settings and container resources untouched.

## Scope and success

Add one operation while retaining existing IDs. The catalog reaches 728 IDs, including 722 callable operations and six local unavailable responses. Offline tests must exercise the wire contract and both MCP surfaces with full coverage. Private endpoint configuration and trust installation are outside this story.
