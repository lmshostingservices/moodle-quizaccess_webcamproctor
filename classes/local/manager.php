<?php
// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

namespace quizaccess_webcamproctor\local;

use stdClass;

/**
 * Shared proctoring logic: baselines, face comparison, site settings and attempt holds.
 *
 * @package   quizaccess_webcamproctor
 * @copyright 2026 LMS Labs
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class manager {
    /** @var string Session key holding baselines waiting for their attempt to be created. */
    const SESSION_KEY = 'quizaccess_webcamproctor_baselines';

    /** @var int Seconds a pending baseline stays valid. */
    const BASELINE_TTL = 1800;

    /**
     * Whether an administrator has paused AI face matching site-wide.
     *
     * @return bool
     */
    public static function is_paused(): bool {
        return (bool) get_config('quizaccess_webcamproctor', 'paused');
    }

    /** @var int Numbers in a face description made by the bundled face model. */
    const DESCRIPTOR_LENGTH = 128;

    /** @var float Face distance at or below which the match is 100%. */
    const DISTANCE_SAME = 0.35;

    /** @var float Face distance at or above which the match is 0%. */
    const DISTANCE_DIFFERENT = 0.8;

    /** @var string Name of the face model, recorded with every result. */
    const MODEL_NAME = 'face-api 1.7.15 (tiny face detector, 128-number face description), in the browser';

    /**
     * Check a face description sent by the browser.
     *
     * @param string $value JSON list of numbers, 'noface', or empty.
     * @return string|null Clean JSON list, 'noface', or null when there is no usable description.
     */
    public static function clean_descriptor(string $value): ?string {
        $value = trim($value);
        if ($value === 'noface') {
            return 'noface';
        }
        if ($value === '' || strlen($value) > 4000) {
            return null;
        }
        $numbers = json_decode($value, true);
        if (!is_array($numbers) || count($numbers) !== self::DESCRIPTOR_LENGTH) {
            return null;
        }
        $clean = [];
        foreach ($numbers as $number) {
            if (!is_int($number) && !is_float($number)) {
                return null;
            }
            if (!is_finite((float) $number) || abs($number) > 10) {
                return null;
            }
            $clean[] = round((float) $number, 5);
        }
        return json_encode($clean);
    }

    /**
     * Compare two face descriptions.
     *
     * @param string $baseline Clean JSON list for the baseline photo.
     * @param string $snapshot Clean JSON list for the snapshot.
     * @return array [distance, confidence 0-100]
     */
    public static function compare_descriptors(string $baseline, string $snapshot): array {
        $a = json_decode($baseline, true);
        $b = json_decode($snapshot, true);
        $sum = 0.0;
        for ($i = 0; $i < self::DESCRIPTOR_LENGTH; $i++) {
            $diff = (float) $a[$i] - (float) $b[$i];
            $sum += $diff * $diff;
        }
        $distance = sqrt($sum);
        $share = (self::DISTANCE_DIFFERENT - $distance) / (self::DISTANCE_DIFFERENT - self::DISTANCE_SAME);
        $confidence = (int) round(100 * max(0, min(1, $share)));
        return [round($distance, 4), $confidence];
    }

    /**
     * The face description of an attempt's baseline photo, if one was made.
     *
     * @param stdClass $baseline The baseline image record.
     * @return string|null
     */
    public static function baseline_descriptor(stdClass $baseline): ?string {
        $result = json_decode((string) $baseline->processresult, true);
        if (!is_array($result) || empty($result['descriptor'])) {
            return null;
        }
        return self::clean_descriptor(json_encode($result['descriptor']));
    }

    /**
     * Number of days images are kept, 0 meaning they are kept until deleted by hand.
     *
     * @return int
     */
    public static function get_retention_days(): int {
        $days = get_config('quizaccess_webcamproctor', 'retentiondays');
        return $days === false ? 90 : (int) $days;
    }

    /**
     * Keep a validated baseline in the session until the attempt it belongs to exists.
     *
     * @param int $quizid The quiz id.
     * @param string $image The validated data URI.
     * @param string|null $descriptor Clean face description from the browser, if any.
     */
    public static function store_pending_baseline(int $quizid, string $image, ?string $descriptor = null): void {
        global $SESSION;
        if (empty($SESSION->{self::SESSION_KEY}) || !is_array($SESSION->{self::SESSION_KEY})) {
            $SESSION->{self::SESSION_KEY} = [];
        }
        $SESSION->{self::SESSION_KEY}[$quizid] = ['image' => $image, 'descriptor' => $descriptor, 'time' => time()];
    }

    /**
     * Take the pending baseline for a quiz out of the session.
     *
     * @param int $quizid The quiz id.
     * @return array|null [data URI, face description or null], or null if there is none or it has expired.
     */
    public static function take_pending_baseline(int $quizid): ?array {
        global $SESSION;
        if (empty($SESSION->{self::SESSION_KEY}[$quizid])) {
            return null;
        }
        $pending = $SESSION->{self::SESSION_KEY}[$quizid];
        unset($SESSION->{self::SESSION_KEY}[$quizid]);
        if ($pending['time'] < time() - self::BASELINE_TTL) {
            return null;
        }
        return [$pending['image'], $pending['descriptor'] ?? null];
    }

    /**
     * Get the proctoring record for a quiz attempt.
     *
     * @param int $attemptid The quiz_attempts id.
     * @return stdClass|null
     */
    public static function get_proctor_attempt(int $attemptid): ?stdClass {
        global $DB;
        $record = $DB->get_record('quizaccess_webcamproctor_attempts', ['attemptid' => $attemptid]);
        return $record ?: null;
    }

    /**
     * Whether this attempt already has a baseline photo.
     *
     * @param int $attemptid The quiz_attempts id.
     * @return bool
     */
    public static function has_baseline(int $attemptid): bool {
        $record = self::get_proctor_attempt($attemptid);
        return $record && !empty($record->baselineimageid);
    }

    /**
     * Save the pending baseline from the session against a quiz attempt owned by the current user.
     *
     * @param stdClass $quizattempt The quiz_attempts record.
     * @return bool True if a baseline was saved.
     */
    public static function attach_pending_baseline(stdClass $quizattempt): bool {
        global $DB, $USER;

        if ((int) $quizattempt->userid !== (int) $USER->id || self::has_baseline($quizattempt->id)) {
            return false;
        }
        $pending = self::take_pending_baseline((int) $quizattempt->quiz);
        if ($pending === null) {
            return false;
        }
        [$image, $descriptor] = $pending;
        $hasface = $descriptor !== null && $descriptor !== 'noface';

        $now = time();
        $transaction = $DB->start_delegated_transaction();
        $record = self::get_proctor_attempt($quizattempt->id);
        if (!$record) {
            $record = (object) [
                'quizid' => $quizattempt->quiz,
                'attemptid' => $quizattempt->id,
                'userid' => $quizattempt->userid,
                'status' => 'pending',
                'snapshotcount' => 0,
                'notificationsent' => 0,
                'submissionblocked' => 0,
                'timecreated' => $now,
                'timemodified' => $now,
            ];
            $record->id = $DB->insert_record('quizaccess_webcamproctor_attempts', $record);
        }
        $imageid = $DB->insert_record('quizaccess_webcamproctor_images', (object) [
            'attemptid' => $record->id,
            'imagetype' => 'baseline',
            'imagedata' => $image,
            'imagesize' => strlen($image),
            'processstatus' => $hasface ? 'processed' : 'unverified',
            'processresult' => $hasface ? json_encode(['descriptor' => json_decode($descriptor), 'time' => $now]) : null,
            'facedetected' => 1,
            'timecreated' => $now,
        ]);
        $DB->update_record('quizaccess_webcamproctor_attempts', (object) [
            'id' => $record->id,
            'baselineimageid' => $imageid,
            'timemodified' => $now,
        ]);
        $transaction->allow_commit();
        return true;
    }

    /**
     * Whether the current user's open attempt at this quiz is on hold for teacher review.
     *
     * @param int $quizid The quiz id.
     * @param int $userid The user id.
     * @return bool
     */
    public static function is_attempt_held(int $quizid, int $userid): bool {
        global $DB;
        $sql = "SELECT 1
                  FROM {quizaccess_webcamproctor_attempts} pa
                  JOIN {quiz_attempts} qa ON qa.id = pa.attemptid
                 WHERE pa.quizid = :quizid
                   AND pa.userid = :userid
                   AND pa.submissionblocked = 1
                   AND qa.state IN ('inprogress', 'overdue')";
        return $DB->record_exists_sql($sql, ['quizid' => $quizid, 'userid' => $userid]);
    }

    /**
     * Whether one quiz attempt is on hold for teacher review, with holds turned on for its quiz.
     *
     * @param int $attemptid The quiz_attempts id.
     * @param int $userid The user who owns the attempt.
     * @return bool
     */
    public static function is_quiz_attempt_held(int $attemptid, int $userid): bool {
        global $DB;
        $sql = "SELECT 1
                  FROM {quizaccess_webcamproctor_attempts} pa
                  JOIN {quizaccess_webcamproctor} s ON s.quizid = pa.quizid
                 WHERE pa.attemptid = :attemptid
                   AND pa.userid = :userid
                   AND pa.submissionblocked = 1
                   AND s.blocksubmission = 1";
        return $DB->record_exists_sql($sql, ['attemptid' => $attemptid, 'userid' => $userid]);
    }

    /**
     * Bootstrap 5 attribute prefix for the running Moodle version (5.0 and later use data-bs-*).
     *
     * @return string Either 'data-bs-' or 'data-'.
     */
    public static function bs_prefix(): string {
        global $CFG;
        return ($CFG->version >= 2025041400) ? 'data-bs-' : 'data-';
    }
}
