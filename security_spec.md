# Security Specification & Threat Model (RBAC Contract Review)

## 1. Data Invariants
1. **No Self-Escalation**: A newly registered user cannot assign themselves `legal_reviewer`, `legal_lead`, or `admin` unless their verified email matches the bootstrapped system administrator (`minwenfeng88@gmail.com`). Standard self-registration is strictly pinned to `role == 'initiator'`.
2. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}/private/info` and are readable/writable only by the owner (`request.auth.uid == userId`) or a verified `admin`.
3. **Owner & Role Isolation on Contracts**:
   - `initiator` can create contracts with `ownerId == request.auth.uid` and list/get only their own contracts (`resource.data.ownerId == request.auth.uid`).
   - `legal_reviewer` and `legal_lead` can list/get all contracts across departments.
   - `admin` manages users and skills, and does not override legal contract dispositions.
4. **Action-Based Updates & Terminal Locking**:
   - Once a contract reaches `status == '已完成'`, legal reviewers cannot alter dispositions unless reopened or overridden by `legal_lead` / `admin`.
   - Only `legal_lead` (or `admin`) can transition a contract to `已完成` (final approval) or publish/toggle official `/rules/{ruleId}`.
   - Only `admin` can update `/users/{userId}.role` or `/skills/{skillId}`.
5. **Temporal Integrity & Path Hardening**:
   - All document IDs match `^[a-zA-Z0-9_\-]+$` and `<= 128` chars.
   - `createdAt` and `updatedAt` must equal `request.time`; `createdAt` and `ownerId` are immutable on updates.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Self-Assigned Admin on Signup**: Unprivileged user attempts `create /users/{uid}` with `{ role: 'admin' }`.
2. **Role Escalation on Profile Update**: `initiator` attempts `update /users/{uid}` changing `role` to `'legal_lead'`.
3. **Shadow Ghost Field Injection**: User creates `/users/{uid}` with extra field `{ isSuperUser: true }`.
4. **PII Cross-User Read**: `legal_reviewer` attempts `get /users/{otherUid}/private/info`.
5. **Blanket Contract Scraping by Initiator**: `initiator` runs `list /contracts` without `where('ownerId', '==', uid)` (rejected because `allow list` checks `resource.data.ownerId == request.auth.uid` for non-legal roles).
6. **Spoofed Contract Ownership**: `initiator` creates `/contracts/{id}` with `ownerId: 'someone-else'`.
7. **Unauthorized Disposition Tampering**: `initiator` attempts to write `/contracts/{id}/dispositions/{fid}`.
8. **Unauthorized Final Sign-Off**: `legal_reviewer` attempts to update `/contracts/{id}` setting `status: '已完成'` and `finalApprovedBy`.
9. **Unauthorized Rule Publishing**: `legal_reviewer` or `initiator` attempts to create/update `/rules/{ruleId}`.
10. **Unauthorized Skill Tampering**: `initiator` attempts to disable `/skills/{skillId}`.
11. **Terminal State Bypass**: `legal_reviewer` tries to overwrite a disposition on a contract whose parent document already has `status == '已完成'`.
12. **Client Timestamp / Audit Log Forgery**: User creates `/audit_logs/{id}` with `actorUid != request.auth.uid` or backdated `createdAt != request.time`, or attempts `update`/`delete` on `/audit_logs/{id}`.
