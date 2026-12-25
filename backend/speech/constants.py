"""
Pure Speech Commands Vocabulary & Label Constants.

Kept free of third-party dataset libraries (`datasets`) and training imports so
JARVIS inference startup never triggers optional dataset-builder code.
"""

WORDS = [
    "yes",
    "no",
    "up",
    "down",
    "left",
    "right",
    "on",
    "off",
    "stop",
    "go",
]

UNKNOWN_WORDS_V1 = [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "bed",
    "bird",
    "cat",
    "dog",
    "happy",
    "house",
    "marvin",
    "sheila",
    "tree",
    "wow",
]

UNKNOWN_WORDS_V2 = UNKNOWN_WORDS_V1 + [
    "backward",
    "forward",
    "follow",
    "learn",
    "visual",
]

SILENCE = "_silence_"
UNKNOWN_LABEL = "_unknown_"

LABELS_V1 = WORDS + UNKNOWN_WORDS_V1 + [SILENCE]
LABELS_V2 = WORDS + UNKNOWN_WORDS_V2 + [SILENCE]
STANDARD_KWS_LABELS = WORDS + [UNKNOWN_LABEL, SILENCE]

TARGET_SAMPLE_RATE = 16000
TARGET_NUM_SAMPLES = 16000  # 1.0 second at 16 kHz

SPEECH_COMMANDS_DL_URL = (
    "https://s3.amazonaws.com/datasets.huggingface.co/SpeechCommands/{name}/{name}_{split}.tar.gz"
)
SPEECH_COMMANDS_LICENSE = "Creative Commons BY 4.0 License"
