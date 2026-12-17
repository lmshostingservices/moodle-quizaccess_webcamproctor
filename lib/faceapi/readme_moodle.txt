face-api 1.7.15 (https://github.com/vladmandic/face-api, MIT licence)
=====================================================================

Files:
- face-api.js: dist/face-api.js from the npm package @vladmandic/face-api 1.7.15, wrapped in
    (function(define, require) { ... window.faceapi = faceapi; })(undefined, undefined);
  so that the library never sees Moodle's RequireJS. Without the wrapper its bundled helpers
  register anonymous AMD modules and its Node.js checks call RequireJS's require().
- model/: tiny_face_detector, face_landmark_68_tiny and face_recognition models from the same
  package, unchanged.

To upgrade: npm pack @vladmandic/face-api@<version>, copy dist/face-api.js and the three models,
add the same wrapper, and update thirdpartylibs.xml.
