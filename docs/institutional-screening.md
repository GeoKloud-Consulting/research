# GeoKloud institutional comparison pilot

This experimental branch adds **Compare submissions** under the Research Integrity Centre. The existing online search and single-manuscript scoring are unchanged. No paid model, private Turnitin access or external scoring service is used.

## Run and review

Serve the repository root with `python -m http.server 8000 --bind 127.0.0.1` and visit [the comparison page](http://127.0.0.1:8000/batch/). Run `node --test tests/batch.test.cjs tests/matcher.test.cjs` for regression checks.

1. Choose all pairs in a class, or one draft with a separate set of reference files. Use authorised, anonymised test documents only.
2. Optionally add an instructor handout. Review the number of words excluded per document and check PDF extraction.
3. Expand a pair and compare the highlighted wording in context. The HTML export contains filenames and excerpts. Protect it as student data.
4. Clear the batch. Downloaded files must be managed separately.

## Method and boundaries

The dedicated browser worker indexes every eligible normalised ten-word window by its literal sequence. It marks matching positions independently in each document. Overlapping windows count once per position. Rearranged paragraphs can match in full without triggering identity. Six-word windows found in the supplied template exclude the corresponding words. A match cannot bridge an exclusion.

The two fractions use the eligible word counts in the respective documents. Pair order uses the larger fraction as a review priority. Illustrative excerpts are capped at eight per pair, each up to 80 words. These are review cues. Neither the direction of copying nor intent can be inferred. Fully excluded text must be inspected separately. Partial PDF extraction disables the identity indicator.

Inputs are limited to 2–40 files plus an optional template, 20 MB per file, three million extracted characters and 250,000 submission words. This is an in-memory index. Nothing becomes a permanent university collection. PDF and DOCX parsing reuse the current jsDelivr readers. Their code has access to document content. Self-host audited dependencies and restrict network access before handling confidential production material. TXT requires no external parser.

## Repository assessment

Reviewed project descriptions, available root licence files and selected implementations. This is a technical assessment, not a line-by-line security or licence audit. Unconfirmed means no licence was established in the root files checked. No third-party repository code was copied or executed. Links point to the supplied forks and may evolve.

| Repository | Licence observed | Decision |
|---|---|---|
| [plagiarism-detection-software](https://github.com/KingsleyAMANKWE/plagiarism-detection-software) | MIT | Bing query generation and second-stage source verification. Retain the separation between finding candidates and checking actual wording. Avoid sending private passages to search providers. |
| [SignsofAI](https://github.com/KingsleyAMANKWE/SignsofAI) | MIT | Writing-style analysis and explainable feedback. A style flag provides no proof of misconduct. Keep it out of the similarity score. |
| [PlagCheck](https://github.com/KingsleyAMANKWE/PlagCheck) | MIT | Reports on MOSS results. Relevant to future programming coursework only. |
| [plagiarism_detection](https://github.com/KingsleyAMANKWE/plagiarism_detection) | Unconfirmed | TF–IDF and cosine retrieval against a MySQL collection. Consider for later retrieval benchmarks. A cosine score cannot quantify copied words. |
| [copy-spotter](https://github.com/KingsleyAMANKWE/copy-spotter) | MIT | Best fit for comparing coursework. Pairwise coverage, template exclusions, local processing and parallel excerpts informed this pilot. |
| [noplag-engine](https://github.com/KingsleyAMANKWE/noplag-engine) | Apache-2.0 | Best model for a persistent institutional collection. Winnowing fingerprints narrow an indexed collection before passage verification. Requires authorised holdings and infrastructure. |
| [Simple-Plagiarism-Checker](https://github.com/KingsleyAMANKWE/Simple-Plagiarism-Checker) | Unconfirmed | Flask and TF–IDF baseline. Use as a retrieval concept only. |
| [turnitinFree](https://github.com/KingsleyAMANKWE/turnitinFree) | Unconfirmed | The README advertises third-party scoring. Access rights, provenance and document handling were not established. Exclude. |
| [text-matcher](https://github.com/KingsleyAMANKWE/text-matcher) | GPL-3.0 | Passage alignment and configurable matching thresholds. Useful evaluation ideas for edited passages. |
| [Free-Turnitin-Plagiarism-Checker](https://github.com/KingsleyAMANKWE/Free-Turnitin-Plagiarism-Checker) | Apache-2.0 | The project warns that the prior endpoints no longer work. Provides no verified institutional archive. Exclude from integration. |
| [Plagiarism-Checker](https://github.com/KingsleyAMANKWE/Plagiarism-Checker) | GPL-3.0 | Google search and n-gram queries. Avoid uploading student excerpts or averaging URL similarities into a verdict. |
| [dolos](https://github.com/KingsleyAMANKWE/dolos) | MIT | Separate programming-assignment option with an interactive local reviewer. Evaluate independently with code samples. |
| [JPlag](https://github.com/KingsleyAMANKWE/JPlag) | GPL-3.0 | Separate programming-assignment option with language-aware comparison. Evaluate with starter code and locally labelled pairs. |

## Before any university rollout

- Benchmark on consented, independently labelled drafts. Separate verbatim reuse, quotations, standard methods, common prompts, reordered text, paraphrases, translations and unrelated controls. Hold out entire source families during evaluation.
- Report passage precision and recall, source retrieval recall, false flags per document, extraction failures and review time by discipline and language. Publish test conditions, thresholds and known limitations. This pilot has no measured institutional accuracy.
- Obtain written permissions for any institutional repository. Define opt-in ingestion, retention, deletion, appeal, role-based access, audit logs and tenant boundaries. Do not silently index student submissions.
- For larger collections, test a separate candidate index with exact verification. Compare it with exhaustive search and measure missed sources before deployment.
- Require trained human review, versioned evidence and an appeal route. No automated sanctions, originality certification or AI-authorship verdict.
