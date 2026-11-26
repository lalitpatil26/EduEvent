# CHANGELOG - Student Event Management Portal Fixes & Enhancements

## [2.1.0] - 2026-10-31

### Project-wide Glassmorphism Implementation (Warm Paper Light & Charcoal Dark)
- **Shared Background Backdrop**:
  - Implemented static multi-stop CSS gradient in `Layout.jsx` with `background-attachment: scroll` for buttery-smooth scrolling (no lag, no blobs, no JS animation).
- **Design Tokens & Theme Foundation (`client/src/glass.css`)**:
  - Light theme: `--glass-bg: rgba(255, 255, 255, 0.55)`, `--glass-bg-strong: rgba(255, 255, 255, 0.78)`, `--glass-border: rgba(255, 255, 255, 0.75)` with 1px outer ring, `--glass-shadow: 0 8px 32px rgba(42, 42, 42, 0.10)`.
  - Dark theme: `--glass-bg: rgba(255, 255, 255, 0.06)`, `--glass-bg-strong: rgba(255, 255, 255, 0.10)`, `--glass-border: rgba(192, 192, 192, 0.18)`, `--glass-shadow: 0 8px 32px rgba(0, 0, 0, 0.45)`.
  - Responsive blur token: `--glass-blur: blur(12px) saturate(160%)` scaled down to `8px` under 640px viewport. Fallback to `var(--bg-card)` on `prefers-reduced-transparency`.
- **Navigation & Brand Experience**:
  - `Navbar.jsx`: Upgraded header container, search pill, notification dropdown, and user menu to glass while preserving solid red sliding tab active indicator.
  - `LoadingScreen.jsx` & `Preloader.jsx`: Centered brand lockup with crisp typography alignment and contrast.
  - `Footer.jsx`: Upgraded to translucent glass-strong footer.
- **Directory, Discovery & Details**:
  - `Landing.jsx`: Transformed hero search bar, trending chips, floating cards, stat counter band, and category tiles to glass.
  - `Events.jsx`: Sticky filter bar, search input, domain pills, and event cards converted to glass.
  - `Clubs.jsx` & `EventDetail.jsx`: Frosted club cards, schedule containers, and sticky checkout sidebar.
- **Registration & QR Ticket Flow**:
  - `Tickets.jsx` & `Modal.jsx`: Upgraded passes to `.glass .glass-highlight` with QR code tiles mounted on solid white backings for guaranteed scanner readability.
- **Dashboards, Tables & Forms**:
  - Student, Organizer, and Admin dashboards, tables, stat metrics, and review dialogs upgraded to `--glass-bg-strong` ensuring $\ge 4.5:1$ text contrast.
  - Chart backings preserved for clean Recharts rendering without blur artifacts.
  - Attendance scanner viewfinder kept dark `#2A2A2A` while scanner cards and live feed use glass-strong.
- **Form Controls & Modals**:
  - `CustomSelect.jsx`: Trigger button and portaled floating menu upgraded to `.glass-strong`.
  - `Toaster`: Configured with glass-strong background and custom shadow.

## [Unreleased] - 2026-10-28

### 1. Step 1: Authentication & Roles
- **Frontend Role Protection (`ProtectedRoute.jsx`, `Login.jsx`)**:
  - Enforced strict role-based dashboard landing redirection (`/admin` for admin, `/organizer` for organizers, `/dashboard` for students).
  - Blocked students from accessing `/admin/*` or `/organizer/*` routes.
- **Backend API Role Guards (`server/src/middleware/auth.js`, `routes/auth.js`, `routes/users.js`)**:
  - Implemented Zod input validation on profile updates.
  - Hardened endpoints against role or email tampering by students.

### 2. Step 2: Database Migration & Event Listing
- **Database Schema Upgrades**:
  - Extended enum `registration_status` with `awaiting_payment`, `pending_approval`, `approved`, `expired`.
  - Added columns `price`, `is_free`, `registration_deadline`, and `extra_fields` to `events` table.
  - Added columns `college_name`, `extra_fields`, `razorpay_order_id`, `razorpay_payment_id`, `amount`, `payment_status`, `paid_at`, `held_until`, and `refund_status` to `registrations` table.
  - Updated registration count triggers to only tally confirmed & approved entries.
- **Student Event Listing (`Events.jsx`)**:
  - Added filter `student_view=true` so students only see approved, uncancelled, non-expired events.
  - Added Free vs Paid badges, capacity full warnings, and registration deadline indicators.
  - Disabled registration CTA button with clear messaging when an event is full, closed, or ended.

### 3. Step 3: 3-Step Registration Flow & Razorpay Payments
- **Step 1: Student Details Form**:
  - Auto-prefilled profile data (name, email - readonly).
  - Validated phone (10-digit), roll number, department, year, college name.
  - Dynamic rendering of organizer custom extra fields (e.g., Team Name, T-shirt size).
- **Step 2: Payment & Seat Hold**:
  - Implemented 10-minute temporary seat hold (`held_until`) while awaiting payment.
  - Automatically resumes existing `awaiting_payment` record if the student returns.
  - Integrated Razorpay order creation and server-side HMAC SHA256 payment signature verification (`server/src/lib/razorpay.js`).
  - Saved `razorpay_order_id`, `razorpay_payment_id`, `amount`, and `paid_at`.
  - Added payment failure handling with a "Retry Payment" option without losing filled details.
- **Step 3: Confirmation**:
  - Post-payment (or free submission) registration moves to `pending_approval`.
  - Dispatched in-app notifications and email alerts.

### 4. Step 4: Admin & Organizer Approval Flow
- **Admin Approvals & Filters (`Dashboard.jsx`, `routes/admin.js`)**:
  - Added Registrations & Approvals section with filters by Event, Status, and Payment Status.
  - Bulk select capability with **Bulk Approve** and **Bulk Reject** buttons.
  - Export filtered registrations to CSV.
  - Rejection flags paid registrations for refund (`refund_pending`).
- **Organizer Dashboard Scoping (`organizer/Dashboard.jsx`)**:
  - Restricted organizers to viewing and approving registrations exclusively for their own events.
  - Displayed Payment Status and Refund Status indicators.

### 5. Step 5: Event Management (Create, Edit, Delete)
- **Create & Edit Event Form Enhancements (`CreateEvent.jsx`, `EditEvent.jsx`)**:
  - Added Free vs Paid toggle with price input and Zod `.catch(0)` to prevent NaN errors.
  - Added Registration Deadline selector.
  - Added Dynamic Extra Registration Fields builder (Add/remove questions with required toggles).
  - Added Event Poster replacement and preview with `multipart/form-data` file uploads.
  - Server validation ensuring capacity cannot be reduced below the count of approved registrations.
- **Safe Event Deletion & Soft Cancellation (`events.js`, `Dashboard.jsx`, `EditEvent.jsx`)**:
  - Added confirmation modal for event deletion.
  - If registrations exist, the event is marked `cancelled` instead of hard deleted, registered students receive notification, and paid registrations are set to `refund_pending`.
  - Permitted hard deletion only when zero registrations exist.
- **Clubs Header Alignment (`Clubs.jsx`)**:
  - Corrected DOM structure removing redundant nested wrapper div around the "Campus Communities" chip.

