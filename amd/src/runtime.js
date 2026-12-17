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

/**
 * Periodic webcam snapshots during a proctored quiz attempt.
 *
 * @module     quizaccess_webcamproctor/runtime
 * @copyright  2025 Essay Grader AI
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Ajax from 'core/ajax';
import {addNotification} from 'core/notification';
import {getString} from 'core/str';
import {describe, load} from 'quizaccess_webcamproctor/facematch';

const SNAPSHOT_WIDTH = 240;
const SNAPSHOT_HEIGHT = 180;
const FACE_WIDTH = 320;
const FACE_HEIGHT = 240;
const MAX_CAMERA_RETRIES = 3;
const STATUS_CHECK_DELAY = 15000;

let config = {};
let stream = null;
let video = null;
let canvas = null;
let facecanvas = null;
let timer = null;
let indicator = null;
let retries = 0;
let held = false;

/**
 * Show a status in the proctoring badge.
 *
 * @param {String} state One of active, warning or error.
 * @param {String} key Language string key.
 * @param {*} param Optional string parameter.
 */
const setIndicator = async(state, key, param) => {
    if (!indicator) {
        return;
    }
    indicator.dataset.state = state;
    indicator.querySelector('.webcamproctor-indicator-text').textContent =
        await getString(key, 'quizaccess_webcamproctor', param);
};

/**
 * Pick the singular string for a count of one, so the badge never says "1 snapshots".
 *
 * @param {String} key Language string key for the plural.
 * @returns {String} The key to use for the current snapshot count.
 */
const countKey = (key) => (config.snapshotcount === 1 ? key + '_one' : key);

/**
 * Call the snapshot web service.
 *
 * @param {String} imagedata The data URI, or an empty string for an event.
 * @param {String} event An event name such as cameralost, or an empty string.
 * @param {String} face The face description made in this browser, see facematch.describe().
 * @returns {Promise}
 */
const send = (imagedata, event, face = '') => Ajax.call([{
    methodname: 'quizaccess_webcamproctor_save_snapshot',
    args: {
        attemptid: config.attemptid,
        imagedata: imagedata,
        imagesize: imagedata.length,
        event: event,
        face: face,
    },
}])[0];

/**
 * Whether the attempt has used up its snapshot allowance.
 *
 * @returns {boolean}
 */
const limitReached = () => config.maxcaptures > 0 && config.snapshotcount >= config.maxcaptures;

/**
 * Stop the camera and any pending snapshot.
 */
const stop = () => {
    if (timer) {
        clearTimeout(timer);
        timer = null;
    }
    if (stream) {
        stream.getTracks().forEach((track) => track.stop());
        stream = null;
    }
};

/**
 * Stop proctoring and tell the student that the attempt is on hold for teacher review.
 */
const putOnHold = async() => {
    if (held) {
        return;
    }
    held = true;
    stop();
    setIndicator('error', 'proctoring_onhold');
    addNotification({
        message: await getString('proctoring_onhold_message', 'quizaccess_webcamproctor'),
        type: 'error',
    });
};

/**
 * Ask the server whether a teacher hold has been placed on the attempt.
 */
const checkStatus = () => {
    if (held) {
        return;
    }
    Ajax.call([{
        methodname: 'quizaccess_webcamproctor_get_attempt_status',
        args: {attemptid: config.attemptid},
    }])[0].then((response) => {
        if (response.success && response.blocked) {
            putOnHold();
        }
        return response;
    }).catch(() => null);
};

/**
 * Take one snapshot, describe the face in it here in the browser, and upload both to Moodle.
 */
const capture = async() => {
    if (!video || !video.videoWidth) {
        return;
    }
    if (video.paused) {
        video.play().catch(() => null);
    }
    canvas.width = SNAPSHOT_WIDTH;
    canvas.height = SNAPSHOT_HEIGHT;
    canvas.getContext('2d').drawImage(video, 0, 0, SNAPSHOT_WIDTH, SNAPSHOT_HEIGHT);
    const imagedata = canvas.toDataURL('image/jpeg', 0.7);
    // The same moment at a slightly larger size gives the face model more to work with.
    facecanvas.width = FACE_WIDTH;
    facecanvas.height = FACE_HEIGHT;
    facecanvas.getContext('2d').drawImage(video, 0, 0, FACE_WIDTH, FACE_HEIGHT);
    const face = await describe(facecanvas);
    if (held) {
        return;
    }
    send(imagedata, '', face).then((response) => {
        if (response.success) {
            config.snapshotcount++;
            setIndicator(response.flagged ? 'warning' : 'active', countKey('proctoring_active_count'), config.snapshotcount);
            // Moodle compares the face straight away; a hold placed by a teacher is picked up a little later.
            checkStatus();
            setTimeout(checkStatus, STATUS_CHECK_DELAY);
        } else if (response.message === 'onhold') {
            putOnHold();
        }
        return response;
    }).catch(() => {
        setIndicator('warning', 'snapshot_failed');
    });
};

/**
 * Schedule the next snapshot at a slightly random time, so students cannot predict it.
 *
 * @param {Number} delay Milliseconds until the next snapshot.
 */
const schedule = (delay) => {
    if (held) {
        return;
    }
    if (limitReached()) {
        setIndicator('active', countKey('proctoring_complete'), config.snapshotcount);
        return;
    }
    timer = setTimeout(() => {
        capture();
        const spread = Math.min(30, config.interval / 2) * 1000;
        schedule(Math.max(15000, config.interval * 1000 + (Math.random() * 2 - 1) * spread));
    }, delay);
};

/**
 * Start the camera, retrying a few times before reporting that it was lost.
 */
const startCamera = async() => {
    if (held) {
        return;
    }
    stop();
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: {width: {ideal: 320}, height: {ideal: 240}, facingMode: 'user'},
            audio: false,
        });
    } catch (error) {
        if (retries < MAX_CAMERA_RETRIES) {
            retries++;
            setIndicator('warning', 'camera_reconnecting', {attempt: retries, max: MAX_CAMERA_RETRIES});
            setTimeout(startCamera, 5000 * retries);
        } else {
            setIndicator('error', 'camera_lost');
            send('', 'cameralost').catch(() => null);
        }
        return;
    }
    retries = 0;
    video.srcObject = stream;
    video.play().catch(() => null);
    stream.getVideoTracks().forEach((track) => track.addEventListener('ended', startCamera));
    setIndicator('active', 'proctoring_active');
    // First snapshot comes at a random point in the first interval.
    schedule((5 + Math.random() * Math.min(config.interval, 25)) * 1000);
};

/**
 * Start proctoring on an attempt page.
 *
 * @param {Object} options Options from PHP.
 * @param {Number} options.attemptid The quiz attempt id.
 * @param {Number} options.snapshotinterval Seconds between snapshots.
 * @param {Number} options.maxcaptures Maximum snapshots per attempt, 0 for unlimited.
 * @param {Number} options.snapshotcount Snapshots already taken.
 */
export const init = (options) => {
    if (indicator) {
        return;
    }
    config = {
        attemptid: options.attemptid,
        interval: options.snapshotinterval || 60,
        maxcaptures: options.maxcaptures || 0,
        snapshotcount: options.snapshotcount || 0,
    };

    indicator = document.createElement('div');
    indicator.className = 'webcamproctor-indicator';
    indicator.setAttribute('role', 'status');
    indicator.dataset.state = 'active';
    // A small self-view keeps the student informed, and browsers pause videos that are not visible.
    video = document.createElement('video');
    video.className = 'webcamproctor-selfview';
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('aria-hidden', 'true');
    indicator.appendChild(video);
    const text = document.createElement('span');
    text.className = 'webcamproctor-indicator-text';
    indicator.appendChild(text);
    document.body.appendChild(indicator);
    canvas = document.createElement('canvas');
    canvas.hidden = true;
    document.body.appendChild(canvas);
    facecanvas = document.createElement('canvas');
    facecanvas.hidden = true;
    document.body.appendChild(facecanvas);
    // Load the face model while the learner reads the first question.
    load().catch(() => null);

    window.addEventListener('pagehide', stop);
    startCamera();
};
