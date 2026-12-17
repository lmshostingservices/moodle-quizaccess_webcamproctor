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

use core\hook\after_config;

/**
 * Hook callbacks.
 *
 * @package   quizaccess_webcamproctor
 * @copyright 2026 LMS Labs
 * @license   http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class hook_callbacks {
    /**
     * Stop a held attempt being saved or submitted.
     *
     * The quiz only asks access rules before it shows the attempt and summary pages. Answers and
     * "Submit all and finish" are posted to processattempt.php, which does not ask them, so a page
     * opened before the hold could still submit the attempt. This closes that gap.
     *
     * @param after_config $hook The hook.
     */
    public static function after_config(after_config $hook): void {
        global $CFG, $SCRIPT, $USER;

        if (during_initial_install() || !empty($CFG->upgraderunning) || CLI_SCRIPT || AJAX_SCRIPT) {
            return;
        }
        if ($SCRIPT !== '/mod/quiz/processattempt.php' || !isloggedin()) {
            return;
        }
        $attemptid = optional_param('attempt', 0, PARAM_INT);
        if (!$attemptid || !manager::is_quiz_attempt_held($attemptid, (int) $USER->id)) {
            return;
        }
        $cmid = optional_param('cmid', 0, PARAM_INT);
        $url = $cmid ? new \moodle_url('/mod/quiz/view.php', ['id' => $cmid]) : new \moodle_url('/my/');
        throw new \moodle_exception('submission_blocked', 'quizaccess_webcamproctor', $url);
    }
}
