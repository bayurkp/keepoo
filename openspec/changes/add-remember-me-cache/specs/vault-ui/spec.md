# Spec Delta

## ADDED Requirements

### Requirement: Expose Remember Me duration and cache management in Unlock and Settings
The Unlock view SHALL provide a Remember Me selector (`Off`, `1 day`, `7 days`) and clear resume/forget controls when a valid cached entry exists, styled cleanly in both Light and Dark modes.

#### Scenario: Resume cached session from Unlock card
- **WHEN** a valid non-expired cache entry exists for the selected vault
- **THEN** the Unlock card displays the remaining TTL and lets the user resume via Quick PIN / Passkey / Device Key or clear the cache
