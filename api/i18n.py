"""Strings for server-rendered pages (NFR-5)."""

VERIFY_STRINGS = {
    "en": {
        "title": "Tape-Truth record", "plate": "Plate", "date": "Inspection date",
        "valid": "Signature valid", "tampered": "Tampered",
        "PASS": "PASS", "MARGINAL": "MARGINAL", "FAIL": "FAIL",
        "note": "Screening result, not an AIS 090 certificate.",
    },
    "ta": {
        "title": "Tape-Truth பதிவு", "plate": "வாகன எண்", "date": "ஆய்வு தேதி",
        "valid": "கையொப்பம் செல்லுபடியாகும்", "tampered": "மாற்றப்பட்டுள்ளது",
        "PASS": "தேர்ச்சி", "MARGINAL": "எல்லை நிலை", "FAIL": "தோல்வி",
        "note": "இது முதற்கட்ட சோதனை முடிவு; AIS 090 சான்றிதழ் அல்ல.",
    },
    "hi": {
        "title": "Tape-Truth रिकॉर्ड", "plate": "वाहन नंबर", "date": "निरीक्षण तिथि",
        "valid": "हस्ताक्षर मान्य", "tampered": "छेड़छाड़ की गई",
        "PASS": "पास", "MARGINAL": "सीमांत", "FAIL": "फेल",
        "note": "यह स्क्रीनिंग परिणाम है, AIS 090 प्रमाणपत्र नहीं।",
    },
}

# English only: the PDF's built-in fonts have no Tamil / Devanagari glyphs.
PDF_STRINGS = {
    "title": "Tape-Truth inspection report", "plate": "Plate", "date": "Inspection date", "zone": "Tape zone",
    "gps": "Location", "ri": "Reflectivity vs new tape", "worst": "worst 10%:",
    "visibility": "Visible from", "indicative": "indicative", "coverage": "Reflective length", "gaps": "gaps",
    "counterfeit": "Possible counterfeit", "yes": "YES", "no": "No", "confidence": "Confidence",
    "pose": "Capture distance, tilt", "detected": "Detected tape", "heatmap": "Reflectivity map",
    "valid": "Signature valid", "tampered": "Tampered", "record": "Record",
    "note": "Screening result, not an AIS 090 certificate. Visibility distance is indicative (low beam, model estimate).",
}
