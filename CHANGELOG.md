# Changelog - Webcam Proctoring Quiz Access Plugin

All notable changes to this plugin will be documented in this file.

## 2.4.3 - 2026-12-18

- Wording only: the companion activity is now called "Verify ID" everywhere (it was "AI Verify ID"), including the quiz setting "Show Verify ID results" and the report heading "Verify ID comparison".
- No settings or data change. Nothing to do after upgrading.

## 2.4.2 - 2026-12-18

- A learner whose attempt is on hold is now sent back to the quiz page with a plain message. Before, the quiz showed its error page with raw HTML in the text.
- The report shows Verify ID results in Verify ID's own words, such as "Pending Review" and "Verified", instead of status codes.
- Tested with AI Verify ID 4.0.0. Nothing to do after upgrading.

## 2.4.1 - 2026-12-18

- Wording only: the plugin now calls its face matching the "built-in face check" everywhere, so learners and staff can see it is part of the plugin, not an outside AI service. The learner notice still says an automated face model compares the photos. Photos that were not compared are now shown as "not checked automatically". The admin heading "Responsible AI" is now "Responsible use".
- No settings or data change. Nothing to do after upgrading.

## 2.4.0 - 2026-12-18

- Faces are now compared by a face model built into the plugin, which runs in the learner's browser. Webcam photos are only ever sent to your own Moodle site, never to another company.
- The outside face-matching service settings (service URL, API key and service name) are removed, and any saved values are deleted on upgrade.
- The baseline photo is checked for a face as soon as it is taken. If no face can be seen, the learner is asked to take it again.
- A snapshot is checked the moment it arrives, so a hold now starts within seconds instead of waiting for the next cron run.
- If the face model cannot run on a learner's device, photos are kept for staff as "not checked by AI" and nobody is flagged automatically.
- Upgrade note: the plugin ZIP is about 8 MB larger because it includes the face model.

## 2.3.4 - 2026-12-17

- Proctoring report: the Snapshots column shows the number on its own, and Lowest match shows just the percentage (no more "1 snapshots" or a repeated "Match confidence" label in every row).
- The webcam badge says "1 snapshot" instead of "1 snapshots".
- Selecting a photo in the report now shows it large (up to 640 pixels wide) instead of barely bigger than the thumbnail.
- Nothing to do after upgrading.

## 2.3.3 - 2026-12-17

- Fixed: an attempt on hold for teacher review could still be submitted from a page that was already open (for example the summary page's "Submit all and finish"). Held attempts can no longer be saved or submitted until a teacher releases them.
- Fixed: students were not told when their attempt was put on hold. Within about 15 seconds of the hold, the webcam badge says "Your attempt is on hold", a message explains what to do, and the camera turns off.
- No more snapshots are taken while an attempt is on hold.
- Proctoring report: "View photos" now jumps to that learner's photos, which are headed with the learner's name. The flagged-attempt notification links straight to them. The quiz description no longer sits above the report.
- The webcam badge now sits at the bottom left, so it no longer covers Moodle's help button.
- Tested on Moodle 5.3.2+. Nothing to do after upgrading.

## 2.3.2 - 2026-12-05

- First release on the LMS Labs store.
- The camera template's photo placeholder now has a valid image source, so Moodle's template check passes.
- Moodle's code checker and PHPDoc checker now pass with no errors or warnings: comments, docblocks and variable names tidied, long lines wrapped. No change to what teachers or students see.
- Added Moodle Plugin CI on GitHub, run on Moodle 4.5, 5.2 and 5.3 with PostgreSQL and MariaDB.
- Tested on Moodle 4.5, 5.2 and 5.3. Nothing to do after upgrading.

## 2.3.1 - 2026-11-27

Release pipeline fixes. No feature changes.

### Changed
- Version number uses Moodle's standard 10-digit format (2026112700).
- Added thirdpartylibs.xml (the plugin bundles no third-party libraries).
- The attempt page reads the attempt id from the page URL, and tests no longer set `$_GET`.
- Raw image data parameters carry their pipeline-ignore note on the same line.

### Upgrading from v2.2.3 or v2.3.0
Those releases used a 13-digit version number, which is higher than 2026112700, so Moodle would refuse the upgrade as a downgrade.
Before installing v2.3.1 on such a site, reset the stored version (all data is kept):

    UPDATE mdl_config_plugins SET value = '2026082901'
     WHERE plugin = 'quizaccess_webcamproctor' AND name = 'version';

Then purge caches and run the upgrade. Sites on v2.2.4 or older upgrade normally.

## 2.3.0 - 2026-11-26

Go-live readiness release. Tested on Moodle 4.5, 5.2 and 5.3.

### Fixed
- Students can start a proctored quiz again: the consent and baseline photo fields are registered in the start form.
- The baseline photo is saved with the attempt, including new attempts.
- Snapshots are taken during the attempt (the runtime script is loaded on attempt pages).
- "Hold attempt for review" now stops a held attempt from being continued or submitted.
- With no face-matching service set, or with AI paused, photos are marked "not checked by AI" instead of flagging every student.
- Version number is above v2.2.3 again, and the v2.2.3 upgrade steps are restored, so sites on v2.2.3 or v2.2.4 upgrade cleanly.
- Report photo pop-up works on Moodle 5.x (Bootstrap 5), and the name fields debugging notice is gone.
- Editing a quiz no longer clears the notification email template and CC addresses.
- Snapshots are refused after the attempt is closed, and only JPEG, PNG or WebP images are accepted.

### Added
- Responsible AI (EU AI Act): plain-language notice before the quiz, consent checkbox, site switch to pause AI checks, processor name setting, and model, threshold and service recorded with each result.
- Site settings for the face-matching service, retention period and pause switch.
- Scheduled task that deletes photos after the retention period.
- Backup and restore of per-quiz settings.
- Privacy export of students' photos and reviewer data.
- Proctoring badge with self-view during attempts, with camera retry and "camera lost" flag.
- New capability quizaccess/webcamproctor:viewverifyid for Verify ID columns.
- PHPUnit tests.

### Changed
- Consent is part of the start form instead of a pop-up, and works with keyboard and screen readers.
- The camera check only looks at brightness and detail, not skin tone.
- All text uses language strings. Code passes the Moodle code checker.
- Report and snapshot capabilities are marked as handling personal data.
- Removed unused third-party library declaration.

## 2.2.4 - 2026-08-29

### Changed
- RELEASE RECOVERY: Republished the reviewed authoritative source under a new immutable tag because the historical tag contained a different source tree. No functional changes.

## 2.0.8 - 2025-12-22

### Changed
- Added official Moodle 5.x compatibility declaration (`$plugin->supported = [400, 500]`)



## 2.0.7 - 2025-12-20

### Changed
- Migrated to centralized download architecture
- Updated versioned ZIP filename

## 2.0.0 - 2025-12-01

### Added
- Enhanced webcam proctoring
- AI-powered behavior analysis
- Photo capture during quiz

## 1.0.0 - 2025-06-01

### Added
- Initial release
- Webcam proctoring for quizzes
- Moodle 4.0+ compatibility
