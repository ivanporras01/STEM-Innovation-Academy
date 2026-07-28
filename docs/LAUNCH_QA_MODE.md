# Launch QA Mode (SUPER_ADMIN only)

Internal pre-launch validation mode. It lets the founder / platform administrator
walk every NOVA STEM HUB course exactly as a student while keeping private QA
controls in a floating toolbar.

## Activation

1. Sign in with the SUPER_ADMIN account (local seed: `superadmin@steminnovationacademy.org` / `nova2026`).
2. Open `/dashboard/admin` → **Launch QA Mode** card → **Enter QA Mode**.
3. `POST /api/qa/mode {"action":"enable"}` sets the `nova_qa_mode` cookie (8 h TTL) and
   the reviewer lands on `/courses`.
4. **Exit** on the toolbar calls `{"action":"disable"}`, clears QA client state and
   returns to `/dashboard/admin`.

While active:

- `/admin` and `/dashboard/admin/**` redirect to `/dashboard/student` (middleware).
- The dashboard sidebar shows the student menu and the NOVA Explorer badge.
- The reviewer is auto-enrolled (`INSTITUTIONAL`) into any course page opened, so the
  real student course/lesson pages are reviewed — no duplicated pages exist.

## User flow

```
SUPER_ADMIN login
  └─ /dashboard/admin ── "Enter QA Mode" ─┐
                                          ▼
                     cookie nova_qa_mode=active (8h)
                                          │
        ┌─────────────────────────────────┴───────────────────────────────┐
        │  student experience: / → /courses → course → module → lesson    │
        │  → quiz → final exam → certificate → /verify                    │
        └─────────────────────────────────┬───────────────────────────────┘
                                          │
                  floating QA toolbar (draggable, collapsible)
   navigation · progress · assessment · certificate · review notes · viewport
                                          │
                                    "Exit" button
                                          ▼
        cookie cleared → admin dashboard, menus and editing controls restored
```

## Toolbar actions

| Group | Actions |
| --- | --- |
| Navigation | Previous / Next lesson, Next incomplete lesson, Course map (all modules + lessons, jump anywhere) |
| Progress | Reset lesson, Reset module, Reset whole course, Complete all lessons |
| Assessment | Show / Hide correct answers, Reveal explanations, Auto-complete quiz |
| Certificate | Simulate course completion, Generate test certificate, View, Verify, Download PDF |
| Review | QA notes + Lesson/Module/Course approval or "needs review" |
| Visual | Desktop / Tablet / Mobile preview |

Certificates produced here are stored with `metadata.qaTest = true` and render
**TEST CERTIFICATE** in the on-screen template and in the generated PDF (file name
`NOVA-TEST-Certificate-<code>.pdf`). Resetting course progress deletes those test
certificates, QA submissions and assessment attempts.

## Security

- Every QA endpoint calls `requireQaReviewerId()`: role must be `SUPER_ADMIN` **and**
  the QA cookie must be present. Hidden UI is never the only protection.
- The final-exam answer key is served exclusively by `/api/qa/exam-answers`.
- `useQaMode()` gates client rendering on the session role, so no other role
  downloads or mounts QA UI behaviour.

## Files

New:

- `src/lib/qa/{constants,session,course-map,progress,certificate-flag,client-state,use-qa-answer-key}.ts`
- `src/app/api/qa/{mode,course-map,progress,certificate,exam-answers,reviews}/route.ts`
- `src/components/qa/{qa-toolbar,qa-course-map-panel,qa-review-panel,qa-mode-launcher,qa-mode-mount}.tsx`

Modified: Prisma schema (`SUPER_ADMIN` role, `QaReview` model), auth config /
middleware / role maps, admin guards, course + lesson pages (QA access), final
assessment panel (answer reveal), certificate template + PDF (TEST marker), seed.

## Database

```prisma
enum Role { … SUPER_ADMIN }
enum QaReviewScope { LESSON MODULE COURSE }
enum QaReviewStatus { NOTE APPROVED NEEDS_REVIEW }

model QaReview {
  id, reviewerId, courseId, courseSlug, moduleId?, lessonId?,
  scope, status, label?, note?, createdAt
}
```

QA observations live only in `QaReview` — never mixed into `LessonProgress`,
`Submission` or production certificate records.
