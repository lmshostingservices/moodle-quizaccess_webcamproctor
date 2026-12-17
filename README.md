# quizaccess_webcamproctor

## Summary

Webcam proctoring for Moodle™ quizzes, with a face check built into the plugin that runs in the learner's browser, and teacher review.

## Description

Before a proctored quiz starts, students read a plain-language notice about what is recorded, give consent and take a baseline photo. During the attempt the plugin takes webcam snapshots at random times and shows a small "webcam proctoring is on" badge with a self-view. A face model built into the plugin runs in the learner's browser and compares each snapshot with the baseline. Photos are only sent to your own Moodle site, never to another company. A low match flags the attempt for a teacher, who makes every decision. Flagged attempts can be put on hold until a teacher has reviewed them.

If the administrator pauses the face check, or the face model cannot run on a learner's device, photos are stored as "not checked automatically" and nobody is flagged.

Features: per-quiz settings (interval, threshold, maximum snapshots, hold, notifications), teacher report with photo pop-up, CSV export, optional AI Verify ID columns, backup and restore of settings, privacy export and deletion of photos, and automatic deletion of photos after a retention period.

Supports Moodle 4.5 to 5.3.

## Site settings

Site administration > Plugins > Activity modules > Quiz > Webcam Proctoring:

- Pause the face check (photos are still taken for teachers, nobody is flagged).
- Photo retention period (default 90 days).

## Third-party code

lib/faceapi contains face-api 1.7.15 by Vladimir Mandic (MIT licence) and its pretrained models. See thirdpartylibs.xml and lib/faceapi/readme_moodle.txt.

## Responsible use

Remote proctoring with face matching is listed as high-risk in the EU AI Act (Annex III 3(d)). This plugin is built so that a person always decides: the face check only flags attempts for review, students are told what happens before they start, the face check can be paused at any time, and the model and threshold used for each result are recorded for review.

## Current Release

Version 2.4.1. See CHANGELOG.md.

## Licence

GNU GPL v3 or later.
