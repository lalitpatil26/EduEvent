# Quality & Testing Verification Guide

This guide provides end-to-end steps to verify all features implemented across the portal: Authentication & Role routing, Event Listing, 3-Step Registration, Razorpay Payments & Seat Holds, Admin Approvals, and Event Management.

---

## 1. Environment & Server Setup

Ensure both servers are running:
- **Backend**: `http://localhost:4000` (Running in `server/`)
- **Frontend**: `http://localhost:5173` (Running in `client/`)

### Test Credentials
| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@college.edu` | `password123` *(or registered admin)* |
| **Organizer** | `organizer@college.edu` | `password123` |
| **Student** | `student@college.edu` | `password123` |

---

## 2. Test Scenarios

### Test 1: Role-Based Routing & Access Control
1. Log in as a **Student**.
   - You should be automatically routed to the Student Dashboard at `/dashboard`.
   - Attempt to manually enter `http://localhost:5173/admin` or `/organizer` in the browser URL bar.
   - **Expected Result**: Redirection blocks access and routes you to the unauthorized/appropriate page.

### Test 2: Student Event Listing (`/events`)
1. Visit `/events`.
2. Observe event cards:
   - Events display badges: **Free** or price tag (e.g., **₹200**).
   - Past events and cancelled events show clear status badges with the "Register" button disabled.
   - Events at full capacity display **"Full"** and prevent duplicate registrations.

### Test 3: Free Event Registration Flow (3-Step Indicator)
1. Select an open free event and click **Register**.
2. **Step 1 (Details Form)**:
   - Full Name and College Email are pre-filled (email is read-only).
   - Enter Phone Number (validated for 10 digits), Roll Number, Department, Year, and College.
   - If the organizer added custom fields (e.g. *Team Name*, *T-shirt size*), fill them out.
   - Click **Submit Registration** (free events skip step 2 directly).
3. **Step 3 (Confirmation)**:
   - Green confirmation alert displays: *"Registration submitted. Waiting for admin approval."*
   - Status badge shows `Pending Approval`.

### Test 4: Paid Event Registration & Razorpay Payment
1. Select an open paid event and click **Register**.
2. **Step 1**: Complete details and click **Continue to Payment**.
3. **Step 2 (Payment Summary & Seat Hold)**:
   - Review event name, student details, and fee amount.
   - Notice the 10-minute seat hold timer warning.
   - Click **Pay Now** to launch Razorpay Checkout.
   - In Razorpay test modal, select **Netbanking / UPI / Card** and click **Success**.
4. **Backend Verification**:
   - Razorpay signature is verified server-side via HMAC SHA256.
   - Payment status changes to `paid`, registration status to `pending_approval`.
5. Check student dashboard: Registration appears with `Paid` and `Pending Approval` badges.

### Test 5: Failed Payment & Resume Flow
1. Start registration on a paid event.
2. In Razorpay modal, select **Failure** or close the popup.
3. Observe:
   - Clear failure notification is shown with a **"Retry Payment"** button.
   - Saved form details are preserved without refilling.
   - If you refresh or return within 10 minutes, the existing `awaiting_payment` hold is resumed rather than creating duplicate registrations.

### Test 6: Admin / Organizer Approvals & Bulk Actions
1. Log in as **Admin** (`/admin`).
2. Scroll to the **Registrations & Approvals** section:
   - Filter by Event, Registration Status (`Pending Approval`, `Approved`, `Rejected`), or Payment Status.
   - Search by student name or roll number.
   - Notice that uncompleted `awaiting_payment` sessions do **NOT** appear in the approval queue.
3. **Individual Action**:
   - Click **Approve** on a registration → QR Ticket generated, student notified in-app and by email.
   - Click **Reject** → Status set to `rejected`. If the registration was paid, `refund_status` is automatically flagged as `refund_pending`.
4. **Bulk Action**:
   - Check multiple rows using the checkboxes.
   - Click **Bulk Approve** or **Bulk Reject**.
5. **CSV Export**:
   - Click **Export CSV** to download a spreadsheet with all student contact details, payment information, and registration statuses.

### Test 7: Event Management (Create, Edit, Delete)
1. Log in as **Organizer** or **Admin**.
2. Navigate to **Create Event** (`/organizer/events/new`):
   - Set Title, Description, Category, Venue, Start/End times.
   - Set a **Registration Deadline**.
   - Toggle **Event Pricing** between Free and Paid (enter amount in ₹).
   - In **Additional Registration Fields**, click **Add Field** to add custom questions (e.g., "GitHub Profile URL").
   - Upload a poster image and submit.
3. **Edit Event**:
   - Open `/organizer/events/:id/edit` (or click "Edit Event" directly from `/events/:id`).
   - Replace the poster with a new image.
   - Modify the price or deadline and save changes.
4. **Delete / Soft Cancel**:
   - In `/organizer` or `/organizer/events/:id/edit`, click **Delete Event**.
   - If the event has registered students, confirm cancellation:
     - Event status transitions to `cancelled`.
     - Registered students receive in-app notifications.
     - Paid students have their registrations flagged for refund (`refund_pending`).
   - If the event has 0 registrations, the event is completely deleted from the database.

