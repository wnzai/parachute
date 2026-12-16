"""Read [{id, text}] on stdin. Emit spans in JS UTF-16 offsets and wall times."""
import json
import platform
import sys
import time
from importlib.metadata import version

from presidio_analyzer import AnalyzerEngine, RecognizerRegistry
from presidio_analyzer.nlp_engine import NlpEngineProvider
from presidio_analyzer.predefined_recognizers import (
    CreditCardRecognizer, EmailRecognizer, IbanRecognizer, IpRecognizer,
    PhoneRecognizer, SpacyRecognizer,
)


def chinese_engine(model):
    nlp = NlpEngineProvider(nlp_configuration={
        "nlp_engine_name": "spacy",
        "models": [{"lang_code": "zh", "model_name": model}],
    }).create_engine()
    registry = RecognizerRegistry(supported_languages=["zh"])
    for recognizer in (EmailRecognizer, CreditCardRecognizer, IpRecognizer, IbanRecognizer):
        registry.add_recognizer(recognizer(supported_language="zh"))
    registry.add_recognizer(PhoneRecognizer(
        supported_language="zh",
        supported_regions=(*PhoneRecognizer.DEFAULT_SUPPORTED_REGIONS, "CN"),
    ))
    registry.add_recognizer(SpacyRecognizer(supported_language="zh"))
    return AnalyzerEngine(nlp_engine=nlp, registry=registry, supported_languages=["zh"])


def analyze(sample):
    text = sample["text"]
    start = time.perf_counter_ns()
    findings = analyzer.analyze(text=text, language=lang)
    ms = (time.perf_counter_ns() - start) / 1e6

    def offset(i):
        return len(text[:i].encode("utf-16-le")) // 2

    return {"id": sample["id"], "ms": ms, "findings": [
        {"type": f.entity_type, "start": offset(f.start), "end": offset(f.end)}
        for f in findings
    ]}


lang = sys.argv[1]
model = {"en": "en_core_web_lg", "zh": "zh_core_web_lg"}[lang]
# Check installation before Presidio attempts to download a missing model.
metadata = {key: version(key) for key in ("presidio-analyzer", "spacy", model, "phonenumbers")}
analyzer = AnalyzerEngine() if lang == "en" else chinese_engine(model)
metadata.update(python=platform.python_version(), threshold=analyzer.default_score_threshold,
                entities=sorted(analyzer.get_supported_entities(language=lang)))
samples = json.load(sys.stdin)
for sample in samples[:10]:
    analyze(sample)
json.dump({"metadata": metadata, "rows": [analyze(s) for s in samples]}, sys.stdout)
