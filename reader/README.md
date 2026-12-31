# The loose-car text reader (works without internet)
Loaded by loose.js the first time a loose car is scanned. Nothing here talks to the internet.
- find.js, read.js: PaddleOCR PP-OCRv3 models (find the words, read the words), Apache License 2.0, https://github.com/PaddlePaddle/PaddleOCR, via RapidOCR. Weights stored at half precision and packed.
- ort.js, engine.js, glue.js: ONNX Runtime Web 1.18.0 (the build without shared memory, because iPhones refuse it), MIT License, https://github.com/microsoft/onnxruntime.

# The carded-car text reader (works without internet)
Loaded by scan.js the first time a carded car is scanned.
- card-lib.js (Tesseract.js 5.1.1), card.js (its worker and tesseract.js-core 5.1.1, SIMD LSTM build), card-words.js (English data, 4.0.0_best_int), all packed. Apache License 2.0, https://github.com/naptha/tesseract.js
