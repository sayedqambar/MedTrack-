# Medicine Reminder Web App (Spring Boot + MySQL)
## Presentation Content (Ready-to-use)

### Slide 1: Title
- Medicine Reminder Web Application
- Built with: Spring Boot (REST), MySQL, HTML/CSS/JS (frontend)
- Security: JWT authentication + OAuth2 (Google/GitHub) (optional)

### Slide 2: Problem Statement
- Patients often forget to take medicines on time.
- Elderly and chronic patients are at higher risk of missed or incorrect dosage.
- Need reminders + dosage safety education (not medical prescription).

### Slide 3: Purpose of the App (from SRS)
- Help users remember medicine schedules.
- Provide educational warnings about safe dosage ranges.
- Reduce high-risk dosage errors with validation and confirmation logic.

### Slide 4: Scope & Key Features
- User registration and login
- Medicine CRUD (Add/Edit/Delete)
- Reminder system (scheduled checks + due-now alarm)
- Dosage validation with warnings and safety alerts
- Medical disclaimer (no prescribing, no diagnosis)

### Slide 5: Users & Roles
- Patient: manages medicines and reminders
- Caregiver/Admin (optional for future): gets risk alerts and reference data
- Current implementation focuses on Patient dashboard

### Slide 6: Tech Stack
- Backend: Spring Boot 3.x (REST API)
- Database: MySQL (Hibernate/JPA)
- Frontend: Static HTML + CSS + JavaScript
- Security: Spring Security, JWT tokens
- OAuth2: Google/GitHub sign-in (requires OAuth keys)

### Slide 7: System Architecture (High Level)
User Browser
  -> Static Web UI (HTML/CSS/JS)
     -> Spring Boot REST Controllers (/api/...)
        -> Service Layer (business logic)
           -> Repository Layer (JPA)
              -> MySQL Database

### Slide 8: Functional Flow (User)
- Register or Sign in
- Go to Dashboard (My medicines)
- Add medicine: name, dosage, frequency, start/end date, reminder times
- App validates dosage using safe min/max
- When time matches reminder: due-now alarm + popup

### Slide 9: Frontend Screens / Pages
- `index.html` (Home / landing)
- `login.html` (Login + optional OAuth buttons)
- `register.html` (Create account)
- `dashboard.html` (My medicines + alarms)
- `forgot-password.html` + `reset-password.html` (Reset flow)
- `verify-otp.html` (optional; email OTP features)

### Slide 10: Database Design (Tables)
- `users`
  - user_id, username, email, password, role, created_at
  - password reset fields: reset_token, reset_token_expiry
  - optional: email verification fields (email_verified, otp_token_hash, otp_token_expiry)
- `medicines`
  - medicine_id, user_id (FK), name, dosage, dosage_unit, frequency
  - start_date, end_date
  - safe_dosage_min, safe_dosage_max
  - side_effects (education), is_high_risk, requires_confirmation
- `medicine_times` (collection table)
  - medicine_id, reminder_time

### Slide 11: Dosage Validation Logic
- If safe min/max provided:
  - below minimum => WARNING, mark HIGH RISK, requires confirmation
  - above maximum => DANGER, mark HIGH RISK, requires confirmation
  - within range => SAFE confirmation message
- Important: Educational only, no prescription.

### Slide 12: Reminder & Alarm Mechanism
- Scheduler runs every minute on the backend to check reminder times.
- Frontend also polls a due-now endpoint (dashboard page).
- When due:
  - plays alert sound (browser audio)
  - shows popup listing medicine(s) due now
  - optional browser notification

### Slide 13: Security Design (JWT)
- Passwords stored using BCrypt
- Login returns JWT token
- Protected APIs require Authorization: Bearer <token>
- Stateless sessions (no server-side session storage)

### Slide 14: Security Design (OAuth2 - Google/GitHub, optional)
- User can sign in with Google or GitHub via OAuth2
- After successful OAuth login:
  - backend creates/updates a user record
  - backend generates JWT and redirects to the dashboard
- Requires OAuth client IDs/secrets

### Slide 15: Reset Password / Forgot Password
- Forgot password endpoint generates a reset token and expiry
- Reset password endpoint updates password after token validation
- Disclaimer: test environment shows link; production should send email

### Slide 16: API Endpoints (Demo-friendly)
- Auth:
  - POST /api/auth/register
  - POST /api/auth/login
  - POST /api/auth/forgot-password
  - POST /api/auth/reset-password
  - (optional) POST /api/auth/request-otp
  - (optional) POST /api/auth/verify-otp
- Medicines:
  - GET /api/medicines
  - POST /api/medicines
  - PUT /api/medicines/{id}
  - DELETE /api/medicines/{id}
- Reminders:
  - GET /api/reminders/due-now
- Disclaimer:
  - GET /api/disclaimer

### Slide 17: Demo Plan (What to Show)
1. Register user
2. Login and open dashboard
3. Add a medicine with:
   - reminder time = current time (for demo)
   - safe min/max (to trigger warning)
4. Wait for due-now alarm + popup
5. Delete the medicine

### Slide 18: Results / Outcomes
- Users receive reminder alarms at scheduled times (demo polling + due-now).
- Dosage safety education reduces high-risk mistakes.
- Users manage medicines in a simple dashboard UI.

### Slide 19: Limitations / Ethical Note
- The app does NOT prescribe or diagnose.
- Educational warnings are guidance only.
- Users should consult healthcare professionals for medical decisions.

### Slide 20: Future Enhancements
- Caregiver notifications and risk dashboards
- Push notifications and background reminder delivery
- Improved dosage range reference data per medicine type
- Edit medicine UI (not just add/delete)
- Audit logs and medicine administration tracking

---
## Presenter Notes (Optional, 30-60 seconds per slide)
- Use SRS statements for motivation (Purpose, Scope, Safety & Ethics).
- Emphasize “Educational only” and “No prescribing”.
- Mention security: BCrypt + JWT (and OAuth2 if configured).
- For reminder demo, set reminder time to current time.

