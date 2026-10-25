# Architecture rules
- First-login password prompts use account-specific auth user metadata, updated atomically with the password, never browser-local flags or role metadata; this keeps completion consistent across devices without changing permissions.
- Keep the current login password only in a transient ref for authenticated password changes; never persist it or expose it in UI.
- Defer role lookups outside auth state callbacks and finish them before resolving the loading state to avoid auth locks and premature access denial.