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
 * Face matching in the learner's own browser.
 *
 * The face model ships inside this plugin (lib/faceapi) and is loaded from this Moodle site only.
 * It turns a photo into a face description of 128 numbers. Photos are never sent anywhere except
 * this Moodle site, and the comparison with the baseline is done by Moodle itself.
 *
 * @module     quizaccess_webcamproctor/facematch
 * @copyright  2025 Essay Grader AI
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Config from 'core/config';

/** @var {String} No face was found in the photo. */
export const NO_FACE = 'noface';

let loading = null;

/**
 * Base URL of the bundled library and models.
 *
 * @returns {String}
 */
const baseUrl = () => Config.wwwroot + '/mod/quiz/accessrule/webcamproctor/lib/faceapi/';

/**
 * Add the bundled face-api script to the page.
 *
 * The bundled copy is wrapped so that it never sees RequireJS (see lib/faceapi/readme_moodle.txt).
 *
 * @returns {Promise<Object>} The face-api library.
 */
const loadScript = () => new Promise((resolve, reject) => {
    if (window.faceapi) {
        resolve(window.faceapi);
        return;
    }
    const script = document.createElement('script');
    script.src = baseUrl() + 'face-api.js';
    script.onload = () => {
        if (window.faceapi) {
            resolve(window.faceapi);
        } else {
            reject(new Error('face-api did not load'));
        }
    };
    script.onerror = () => reject(new Error('face-api did not load'));
    document.head.appendChild(script);
});

/**
 * Load the library and the three small models it needs, once per page.
 *
 * @returns {Promise<Object>} The face-api library, ready to use.
 */
export const load = () => {
    if (!loading) {
        loading = loadScript().then(async(faceapi) => {
            const models = baseUrl() + 'model';
            await faceapi.nets.tinyFaceDetector.loadFromUri(models);
            await faceapi.nets.faceLandmark68TinyNet.loadFromUri(models);
            await faceapi.nets.faceRecognitionNet.loadFromUri(models);
            return faceapi;
        });
        loading.catch(() => {
            loading = null;
        });
    }
    return loading;
};

/**
 * Describe the face in a photo.
 *
 * @param {HTMLCanvasElement|HTMLImageElement|HTMLVideoElement} input The photo.
 * @returns {Promise<String>} JSON list of 128 numbers, NO_FACE, or an empty string if the model
 *     could not run on this device (the photo is then kept for people to check).
 */
export const describe = async(input) => {
    try {
        const faceapi = await load();
        const result = await faceapi
            .detectSingleFace(input, new faceapi.TinyFaceDetectorOptions({inputSize: 320, scoreThreshold: 0.4}))
            .withFaceLandmarks(true)
            .withFaceDescriptor();
        if (!result) {
            return NO_FACE;
        }
        return JSON.stringify(Array.from(result.descriptor, (value) => Math.round(value * 100000) / 100000));
    } catch (error) {
        return '';
    }
};
