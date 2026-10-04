# Smart Print Station

Build a complete, production-style MVP web application called Smart Automated Print Station for a college stationery.

The purpose of this application is to automate the complete printing process so that a student can scan a QR code, upload a PDF, select printing options, see the exact price, pay online, enter a FIFO print queue, and have the document automatically printed through the stationery's connected printer without manual operator intervention.

IMPORTANT:
Do NOT build only a static UI or demo screens.
Build the complete working application architecture, database, authentication, validation, pricing logic, order management, queue management, admin dashboard, payment-ready flow, and print-agent integration layer.

The application must be mobile-first because most students will open it by scanning a QR code on their phone.

==================================================

PRODUCT NAME
==================================================

SmartPrint — College Self-Service Printing System

Tagline:
"Scan. Upload. Pay. Print."

==================================================
2. PRIMARY GOAL

Replace the current manual workflow:

Student → Email/WhatsApp → Stationery Staff → Find File → Modify Settings → Print → Collect

with:

Student → QR Scan → Upload PDF → Select Options → Pay → FIFO Queue → Automatic Print → Collect

The stationery should require minimal human intervention.

==================================================
3. USER TYPES

There are two main roles:

A. STUDENT
B. ADMIN / STATIONERY OPERATOR

There should be no complicated student registration in the MVP.

Student should be able to use the printing service quickly through a QR code.

Admin should have secure login.

==================================================
4. TECHNOLOGY STACK

Use a simple, low-cost architecture.

Frontend:

React

TypeScript

Tailwind CSS

Responsive mobile-first UI

Backend / Database:

Supabase

Supabase PostgreSQL

Supabase Storage

Supabase Authentication for admin

Do not introduce unnecessary infrastructure.

The MVP should be designed to run with minimum hosting cost.

==================================================
5. MAIN STUDENT FLOW

Create the following exact flow:

STEP 1:
Student scans a QR code placed at the stationery.

STEP 2:
Open the SmartPrint mobile web application.

STEP 3:
Landing page displays:

"Print your document in seconds."

Buttons:

Start Printing

Also show:

Fast

Secure

Automatic

STEP 4:
Student clicks "Start Printing".

STEP 5:
Show document upload screen.

Allow:

PDF only

Maximum file size configurable

Display selected filename

Display PDF page count after upload

Remove / replace file option

Reject:

Non-PDF files

Oversized files

Empty files

Corrupted files if detectable

STEP 6:
After upload, display PRINT SETTINGS.

Settings:

Page orientation:

Portrait

Landscape

Color:

Black & White

Color

Sides:

Single-sided

Double-sided

Copies:

Number input

Minimum 1

Configurable maximum

Page range:

All pages

Custom page range

Example:
1-5, 8, 10-12

Validate page ranges properly.

STEP 7:
PRICE CALCULATION

Show a live price summary.

Example:

Pages: 10
Copies: 2
Color: B&W
Sides: Single-sided

Total: ₹40

Pricing must NOT be hardcoded in the frontend.

Create configurable pricing in the database.

Example pricing table:

B&W single-side = ₹2/page
Color single-side = ₹10/page
B&W double-side = configurable
Color double-side = configurable

Admin should be able to change pricing.

The system must automatically calculate the final cost.

Pricing formula should consider:

Number of printable pages

Copies

Color/B&W

Single/double-sided

If double-sided pricing is different, handle it correctly using configurable pricing.

STEP 8:
ORDER SUMMARY

Display:

Document
Pages
Copies
Orientation
Color
Sides
Final Amount

Button:

"Proceed to Payment"

STEP 9:
PAYMENT

Create a payment-ready architecture.

Primary intended payment method:
UPI / Razorpay

Do not mark an order as paid merely because the user clicked a button.

Payment confirmation must come from verified backend/payment response or webhook.

For local development, also create a DEVELOPMENT MODE payment simulator so the complete application can be tested without real money.

Development payment flow:

"Test Payment"

→ Payment Success

Production flow:

Razorpay Checkout
→ Payment verification
→ Order becomes PAID

STEP 10:
AFTER SUCCESSFUL PAYMENT

Generate:

Order ID

Queue number

Timestamp

Example:

Order ID: SP-20260907-00124
Queue Position: 7

Show:

"Payment successful"

"Your document has been added to the print queue."

Display:

Queue position

Estimated wait time

Order status

==================================================
6. FIFO QUEUE SYSTEM

THIS IS A CRITICAL REQUIREMENT.

All paid print jobs must follow FIFO:

First In → First Out

Example:

Job 101 → Rahul → 10:01 AM
Job 102 → Abhay → 10:02 AM
Job 103 → Aman → 10:03 AM

Print order must always be:

101
102
103

Do NOT allow random processing.

Queue ordering should be based on successful payment confirmation timestamp or server-side queue sequence number.

Create a queue system with statuses:

PENDING
PROCESSING
PRINTING
COMPLETED
FAILED
CANCELLED

Recommended lifecycle:

PAYMENT_PENDING
→ PAID
→ QUEUED
→ PROCESSING
→ PRINTING
→ COMPLETED

Failure:

PRINTING
→ FAILED

Create retry capability for failed jobs.

==================================================
7. CONCURRENT USERS

The system must support many students using the system at the same time.

Example:

50 students upload documents within a few minutes.

The backend must:

create separate orders

assign unique IDs

avoid duplicate jobs

maintain FIFO ordering

avoid race conditions

Do NOT trust frontend timestamps for ordering.

Use server-side timestamps and/or atomic queue sequence numbers.

==================================================
8. PRINT JOB DATABASE

Create a proper database schema.

Suggested tables:

users
admins
print_orders
print_files
print_settings
payments
print_queue
printers
system_settings
activity_logs

Important print_order fields:

id
order_number
status
created_at
paid_at
started_at
completed_at
failed_at
total_amount
retry_count

Important print_settings fields:

order_id
orientation
color_mode
duplex
copies
page_range
page_count

Important queue fields:

id
order_id
queue_number
status
created_at
processing_started_at
completed_at

==================================================
9. DOCUMENT STORAGE

Store uploaded PDFs securely using Supabase Storage.

Do NOT make uploaded PDFs publicly accessible.

Use secure access policies.

Each print order should have its own file reference.

Use random/unique file names.

Example:

orders/{order_id}/document.pdf

Implement automatic deletion policy.

After a configurable retention period, files should be deleted.

Default:
Delete shortly after successful completion or after a limited retention window.

This is important for privacy and storage cost.

==================================================
10. SECURITY

Implement:

PDF-only validation

Maximum file size

Maximum page count

Secure storage

Signed URLs / secure file access

No public file listing

Admin authentication

Role-based access

Payment verification

Server-side price calculation

Server-side order validation

Rate limiting strategy / abuse protection

Do not expose secrets in frontend

Never trust:

frontend price

frontend payment success

frontend queue position

frontend order status

Recalculate important values server-side.

==================================================
11. STUDENT ORDER TRACKING

After payment, student should see an order tracking page.

Statuses:

Payment Processing
Payment Successful
Queued
Printing
Completed
Failed

Example UI:

Order #SP-000124

✓ Payment Successful
✓ Added to Queue
● Waiting for Printer

Queue Position: 7
Estimated Wait: 8 minutes

Status: Queued

When printing starts:

"Your document is now being printed."

When completed:

"Printing completed. Please collect your document."

==================================================
12. ESTIMATED WAIT TIME

Calculate an approximate wait time from queue position.

Example:

Queue position × configurable average print-job time.

Admin should be able to configure:

Average job processing time.

The estimate is only informational.

==================================================
13. ADMIN DASHBOARD

Create a clean desktop-friendly admin dashboard.

Admin login page.

Dashboard sections:

A. Overview
B. Print Queue
C. Orders
D. Pricing
E. Printer
F. Settings
G. Logs

==================================================
14. ADMIN OVERVIEW

Show:

Today's Orders
Today's Revenue
Pending Jobs
Completed Jobs
Failed Jobs
Printer Status

Example:

Orders Today: 124
Revenue Today: ₹1,860
Pending: 8
Completed: 113
Failed: 3

==================================================
15. ADMIN QUEUE PAGE

Display live queue:

Queue #
Order ID
Time
Pages
Copies
Color
Sides
Amount
Status

Example:

1 | SP-001 | 10:01 | 5 | 2 | B&W | Single | ₹20 | Completed
2 | SP-002 | 10:03 | 12 | 1 | Color | Single | ₹120 | Printing
3 | SP-003 | 10:04 | 8 | 1 | B&W | Double | ₹12 | Queued

Admin should be able to:

View job

Retry failed job

Cancel job where appropriate

Pause printing

Resume printing

IMPORTANT:
Admin must NOT normally reorder FIFO jobs.

If an override is required, it must be explicitly logged.

==================================================
16. PRINTER MANAGEMENT

The architecture must support connection to a physical printer.

IMPORTANT REAL-WORLD REQUIREMENT:

The web application itself cannot reliably send a direct print command to a normal USB/local printer from the student's phone.

Therefore create a separate concept called:

PRINT AGENT

Architecture:

Student Browser
↓
Supabase / Backend
↓
Print Queue
↓
Local Print Agent
↓
College PC
↓
Printer

The Print Agent runs on the computer physically connected to the printer.

The Print Agent should:

Authenticate securely with the backend

Poll or subscribe to pending print jobs

Get the required print file securely

Download the PDF

Apply the selected print settings

Send the job to the operating system's print spooler

Report status back to backend

Mark the job completed

Retry failures according to configured rules

For MVP, implement the print-agent integration as a separate Node.js service/script.

Use clear interfaces so the print agent can later be packaged into a Windows application.

==================================================
17. PRINT AGENT MVP

Create a folder/module:

/print-agent

The print agent should contain:

configuration

secure backend authentication

queue polling/subscription

PDF download

print command execution

status reporting

retry handling

logging

Design it to support a Windows PC connected to the printer.

The exact OS-level printing command can be abstracted behind a PrintAdapter interface.

Example conceptual interface:

printJob(file, settings)

return:
success / failure

Do not tightly couple the entire application to one printer model.

==================================================
18. MULTI-PRINTER SUPPORT

Even though MVP may use one printer, architect the database for multiple printers.

Printer table:

id
name
location
status
last_seen_at
capabilities
is_active

Later, jobs can be routed to different printers.

For MVP:
Use one active printer.

==================================================
19. PRINTER FAILURE HANDLING

Handle:

Printer offline

PC offline

Paper unavailable

Printer error

Print command failure

File download failure

Network failure

If printer is offline:

Do NOT lose the order.

Keep it in queue.

Admin dashboard should show:

"Printer Offline"

When the printer returns:

Resume processing automatically.

==================================================
20. PAYMENT FAILURE HANDLING

Possible states:

PAYMENT_PENDING
PAID
PAYMENT_FAILED
PAYMENT_EXPIRED

Do not print if payment is not verified.

If payment succeeds but browser closes:

Order must still be recognized as PAID through backend/webhook.

==================================================
21. DUPLICATE PAYMENT / DUPLICATE PRINT PROTECTION

This is critical.

One paid order should produce only one print job unless the admin explicitly retries a failed job.

Use:

unique payment IDs

unique order IDs

idempotency logic

job status checks

Never print the same successful job twice because of a refresh or duplicate webhook.

==================================================
22. ADMIN PRICING SYSTEM

Create a pricing configuration page.

Example:

B&W:
Single-side: ₹2/page
Double-side: ₹3/sheet

Color:
Single-side: ₹10/page
Double-side: ₹15/sheet

Allow admin to edit prices.

Show preview:

"B&W Single-side = ₹2"

Changes must be stored in database.

Price calculations must use current active pricing.

==================================================
23. SETTINGS

Admin should configure:

Maximum PDF size
Maximum pages
Maximum copies
Average print time
File retention period
Currency
Pricing
Store/stationery name

==================================================
24. UI / DESIGN

Design should look like a real modern college self-service product.

Use:

clean

minimal

professional

fast

mobile-first

Do not make it visually overloaded.

Primary experience:
Simple and very clear.

Student homepage should have:

Logo
"SmartPrint"
"Print your documents without waiting."

Large button:

START PRINTING

Use clear progress indicators:

Upload

Settings

Payment

Queue

Printing

Completed

==================================================
25. STUDENT UI SCREENS

Build these screens:

Landing Page

Upload Document

Print Settings

Price Summary

Payment

Payment Success

Queue Tracking

Printing Status

Completed

Failed / Retry

==================================================
26. ADMIN UI SCREENS

Build:

Admin Login

Dashboard

Queue

Orders

Order Details

Pricing

Printer Management

Settings

Activity Logs

==================================================
27. QR CODE

The QR code should simply point to the public student printing page.

Make it easy for admin to access the printing URL.

Add a page:

/admin/qr

Display:

QR code

Printing URL

Download QR code

Print QR code

==================================================
28. ORDER DETAILS

Each order should show:

Order ID
Document name
Page count
Copies
Orientation
Color mode
Duplex
Page range
Amount
Payment status
Queue position
Print status
Created time
Completed time

==================================================
29. LOGGING

Create activity logs for important events:

Order created
File uploaded
Payment initiated
Payment successful
Payment failed
Added to queue
Print started
Print completed
Print failed
Print retried
Order cancelled

Admin should be able to inspect logs.

==================================================
30. ERROR HANDLING

Every failure should give the user a meaningful message.

Examples:

"Only PDF files are supported."

"Your file is larger than the allowed limit."

"Payment could not be verified. Please try again."

"Your document is safely saved in the queue."

"Printer is temporarily unavailable. Your order has not been lost."

Do not show technical stack traces to students.

==================================================
31. MOBILE RESPONSIVENESS

This is mandatory.

Student UI must work well on:

Android phones

iPhones

tablets

desktop

Buttons should be large enough for mobile use.

Upload should work from phone file picker.

==================================================
32. DATABASE SECURITY / ACCESS CONTROL

Use Supabase Row Level Security.

Students should NOT be able to access all orders.

Admin should have full management privileges.

Sensitive operations should happen through secure backend/server functions.

==================================================
33. DEVELOPMENT MODE

Create a clear development mode.

In development:

Use test payment simulation

Use mock printer / print agent

Allow test orders

Allow admin login

Show debug information only in development

Production mode:

Real payment gateway

Real print agent

Real printer

==================================================
34. MOCK PRINT MODE

VERY IMPORTANT FOR TESTING.

Create:

"Mock Printer"

When enabled:

Queued job
→ Print Agent receives job
→ waits a configurable few seconds
→ reports PRINTING
→ reports COMPLETED

This allows the entire system to be tested without a physical printer.

Admin should see:

Printer Mode:
MOCK / REAL

==================================================
35. API / BACKEND SERVICES

Create clear backend functions/endpoints for:

upload document

create order

calculate price

create payment

verify payment

add queue job

get queue status

get order status

claim next print job

update print status

retry failed job

printer heartbeat

admin pricing update

Use secure server-side logic.

==================================================
36. QUEUE PROCESSING RULE

Only one print job should be actively processed by a single printer at a time.

Pseudo logic:

Find oldest QUEUED paid job
→ lock it
→ mark PROCESSING
→ send to printer
→ mark PRINTING
→ wait for result
→ COMPLETED or FAILED

Prevent two workers from processing the same job.

Use database locking / atomic state transition.

==================================================
37. JOB RECOVERY

If the Print Agent or PC restarts:

It should reconnect.

If a job was PROCESSING but no completion was recorded:

The system should detect stale jobs.

Admin should be able to retry safely.

Do not create duplicate print jobs automatically without checking job state.

==================================================
38. PERFORMANCE

The system should be lightweight.

Avoid unnecessary libraries.

Use lazy loading where useful.

Do not process huge PDFs entirely in the browser when backend processing is more appropriate.

==================================================
39. LOW-COST REQUIREMENT

This project is specifically for a college stationery.

The solution should minimize cost.

Do NOT require:

expensive cloud infrastructure

Raspberry Pi in MVP

dedicated server

complicated microservices

Kubernetes

paid analytics tools

Use:

Supabase free/low-cost tier where possible

Existing college PC

Existing printer

QR code

Simple Node.js print agent

The existing PC should act as the local print controller.

==================================================
40. MVP BOUNDARY

Must have:

✓ PDF upload
✓ PDF validation
✓ Page count
✓ Print settings
✓ Dynamic pricing
✓ Order creation
✓ Payment-ready architecture
✓ Development test payment
✓ Real-payment integration structure
✓ FIFO queue
✓ Queue position
✓ Estimated waiting time
✓ Admin dashboard
✓ Order management
✓ Printer status
✓ Mock printer
✓ Real print-agent interface
✓ Error handling
✓ Secure file storage
✓ Auto-delete policy
✓ Logs

Do NOT prioritize these for MVP:

WhatsApp printing

AI

Student wallet

College ERP integration

OCR

Multi-campus support

Advanced analytics

Keep those as future scope only.

==================================================
41. FUTURE FEATURES

Architect the product so these can be added later:

Multiple printers

Multiple stationery locations

Student login

College ID login

Wallet

WhatsApp document submission

Email printing

Cloud printing

Printer load balancing

Advanced analytics

Coupons

Refund management

Notifications

SMS/email alerts

==================================================
42. ACCEPTANCE CRITERIA

The MVP is considered successful when this complete test works:

Student scans QR.

Student uploads a valid PDF.

Page count is detected.

Student selects:

B&W

Portrait

Single-sided

Copies

System calculates correct price.

Student completes development/test payment.

Order becomes PAID.

Order enters FIFO queue.

Queue number is assigned.

Student sees queue position.

Mock/real print agent receives the oldest job.

Job moves to PRINTING.

Job moves to COMPLETED.

Student sees completed status.

Admin sees the order in dashboard.

PDF is removed according to retention policy.

FIFO test:

Create 5 orders:

A
B
C
D
E

System MUST process:

A → B → C → D → E

Failure test:

If B fails:

A → B failed → retry B

C must not print before B unless admin explicitly changes policy.

Payment test:

If payment fails:

Order MUST NOT enter print queue.

Duplicate webhook test:

Two success callbacks for the same payment MUST NOT create two print jobs.

Printer offline test:

Job stays QUEUED.
No job is lost.
When printer reconnects, queue resumes.

==================================================
43. IMPORTANT IMPLEMENTATION INSTRUCTION

Build this incrementally but deliver a coherent working application.

Start with:

Database schema

Authentication

Student print flow

Pricing engine

Order system

FIFO queue

Admin dashboard

Mock print agent

Real print-agent integration interface

Payment integration

Do not leave important screens as placeholders.

Do not use fake hardcoded orders in the final UI.

Use real database-backed data.

Where external credentials are required, create the integration correctly and provide a clear configuration area / environment variable structure.

==================================================
44. PROJECT STRUCTURE

Use a clean maintainable structure similar to:

/src
/components
/pages
/hooks
/lib
/services
/types

/backend or server functions

/print-agent

/database or migrations

Clearly separate:

UI

business logic

database

payment

queue

printer integration

==================================================
45. FINAL UX TARGET

The student experience should feel like:

SCAN QR
↓
UPLOAD PDF
↓
CHOOSE SETTINGS
↓
SEE PRICE
↓
PAY
↓
GET QUEUE NUMBER
↓
WATCH STATUS
↓
COLLECT PRINT

The admin experience should feel like:

LOGIN
↓
SEE QUEUE
↓
SEE PRINTER
↓
SEE ORDERS
↓
SEE REVENUE
↓
MANAGE PRICING
↓
HANDLE ERRORS

Build the application with production-quality UX, proper validation, secure backend logic, clean database design, and a realistic local printer integration architecture.

The final result should be a fully functional college stationery self-service printing MVP, not just a visual prototype.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://smart-stationery-print.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/bb2c6618-0893-4180-bfbe-bcb2608adc4d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
