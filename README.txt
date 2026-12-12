SECURITY+ PRACTICE LAB — SY0-801 (V8)
====================================

A responsive, installable study web app with offline support.

CONTENT INCLUDED
----------------
- 333 original multiple-choice questions (111 topic groups × Beginner / Intermediate / Advanced)
- Coverage across all five SY0-801 domains and objectives 1.1 through 5.6
- 15 interactive PBQ-style simulations with per-task partial-credit scoring
- 60 flashcards for active recall
- Domain and difficulty performance reports
- Bookmarks for individual questions
- Randomized 90-question timed mock examination (90 minutes)
- Local progress saving, export, and reset controls
- Installable PWA and offline cache after first HTTPS visit
- Standalone HTML file for basic local use without hosting

MOCK EXAM DISTRIBUTION
----------------------
The 90-question multiple-choice mock uses this weighted distribution:
- Domain 1.0 General Security Concepts: 14 questions
- Domain 2.0 Threats, Vulnerabilities, and Attacks: 22 questions
- Domain 3.0 Security Architecture: 17 questions
- Domain 4.0 Security Operations: 24 questions
- Domain 5.0 Security Program Management and Oversight: 13 questions

This closely approximates the official domain weights (16%, 24%, 19%, 27%, 14%).
PBQ simulations are separate practice exercises; they are not included in the 90-question MCQ mock.
The app reports a raw percentage only. It does not convert results to CompTIA's scaled score.

RUN LOCALLY
-----------
Option A — standalone file:
1. Extract this ZIP.
2. Open Security-Plus-Practice-Lab-Standalone.html in a modern browser.
3. The app's quiz and local progress features work without hosting. PWA installation and service-worker
   offline caching require an HTTPS website (or localhost).

Option B — local web server:
1. Open a terminal in this folder.
2. Run: python -m http.server 8000
3. Open http://localhost:8000 in your browser.

PUBLISH FREE WITH GITHUB PAGES
------------------------------
1. Create a new public GitHub repository, e.g. security-plus-practice-lab.
2. Upload the files in this folder to the repository root. At minimum upload:
   index.html, styles.css, app.js, manifest.json, sw.js, icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png
3. Open repository Settings > Pages.
4. Under Build and deployment, choose Deploy from a branch.
5. Choose branch main and folder /(root), then Save.
6. Open the HTTPS URL GitHub Pages provides.
7. Open the site once while online so the service worker can cache the app.

INSTALL ON A PHONE
------------------
Android:
- Open the published HTTPS URL in Chrome.
- Use the Install app prompt or browser menu > Install app / Add to Home screen.

iPhone:
- Open the published HTTPS URL in Safari.
- Tap Share > Add to Home Screen.

OFFLINE AND PROGRESS
--------------------
- After the first successful online visit on the published site, the app shell is cached for offline use.
- Progress, bookmarks, PBQ scores, and flashcard marks are stored in local browser storage on that device.
- Browser data clearing or switching browsers/devices may erase or not share progress. Use Export my progress
  to keep a JSON copy of your study record.

IMPORTANT EXAM NOTES
--------------------
- This content is original practice material, not actual CompTIA exam questions or exam dumps.
- The app is independent and is not affiliated with, endorsed by, or sponsored by CompTIA.
- The 80% figure is only a suggested personal study target, not an official passing percentage.
- Confirm the exam code and official objectives before booking; CompTIA may update exam details.
- This release is mapped to Security+ SY0-801 V8 objectives.

OFFICIAL OBJECTIVES REFERENCE
-----------------------------
CompTIA Security+ SY0-801 V8 Exam Objectives (Version 2.0):
https://assets.ctfassets.net/82ripq7fjls2/6TYWUym0Nudqa8nGEnegjG/efe4d00ab0b7980a594b83edf67db802/CompTIA_Security__SY0-801_Exam_Objectives__2.0_.pdf

FILE GUIDE
----------
index.html                         PWA app page with embedded question data
styles.css                         Responsive app styling
app.js                             App logic
manifest.json                      Install metadata
sw.js                              Offline service worker
icon.svg                           App icon
Security-Plus-Practice-Lab-Standalone.html   Single-file local version
questions.json / pbqs.json / flashcards.json  Editable content source data
build_data.py                      Question data generator/source
Trigger GitHub Pages rebuild
