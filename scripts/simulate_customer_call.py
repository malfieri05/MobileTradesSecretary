#!/usr/bin/env python3
import json
import os
import pathlib
import urllib.error
import urllib.request


def load_env(path: pathlib.Path) -> None:
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        if key and value and key not in os.environ:
            os.environ[key] = value


def synthesize(text: str, output_path: pathlib.Path) -> None:
    api_key = os.environ.get("ELEVENLABS_API_KEY")
    voice_id = os.environ.get("ELEVENLABS_VOICE_ID")
    model_id = os.environ.get("ELEVENLABS_MODEL_ID", "eleven_multilingual_v2")

    if not api_key or not voice_id:
        raise RuntimeError("Missing ELEVENLABS_API_KEY or ELEVENLABS_VOICE_ID in .env")

    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=mp3_44100_128"
    payload = {
        "text": text,
        "model_id": model_id,
        "voice_settings": {
            "stability": 0.4,
            "similarity_boost": 0.8,
            "style": 0.2,
            "use_speaker_boost": True,
        },
    }
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url=url,
        data=data,
        headers={
            "xi-api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "audio/mpeg",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=60) as response:  # nosec B310
            audio_bytes = response.read()
    except urllib.error.HTTPError as exc:
        error_body = exc.read().decode("utf-8", errors="ignore")
        raise RuntimeError(
            f"ElevenLabs API error {exc.code}: {error_body or exc.reason}"
        ) from exc
    output_path.write_bytes(audio_bytes)


def main() -> None:
    project_root = pathlib.Path(__file__).resolve().parents[1]
    load_env(project_root / ".env")

    turns = [
        (
            "customer_1",
            "Hi, my RV is stuck at a gas station in Mesa and won't start. Can someone come out today?",
        ),
        (
            "secretary_1",
            "Absolutely, we can help with that. I can schedule a same-day mobile diagnostic. "
            "Can I get your name, callback number, and the RV make and model?",
        ),
        (
            "customer_2",
            "My name is David Ross, phone number 480-555-0198, and it's a 2018 Thor Freedom Elite.",
        ),
        (
            "secretary_2",
            "Thank you, David. Are you seeing any dashboard warning lights, and does the engine crank at all when you turn the key?",
        ),
        (
            "customer_3",
            "Yes, the battery light is on and it just clicks once. No crank after that.",
        ),
        (
            "secretary_3",
            "Got it. That sounds like a battery, starter, or charging-system issue. "
            "I have a technician available between 10 and noon. The diagnostic call-out is 100 dollars, "
            "and any repair is quoted before work starts. Would you like me to lock that in?",
        ),
        (
            "customer_4",
            "Yes please, book it.",
        ),
        (
            "secretary_4",
            "Perfect, you're confirmed for today between 10 and noon at the Mesa gas station location. "
            "You'll get a text confirmation shortly, and the technician will call when they're en route.",
        ),
    ]

    out_dir = project_root / "test-audio" / "customer-call-simulation"
    out_dir.mkdir(parents=True, exist_ok=True)

    transcript_path = out_dir / "transcript.txt"
    transcript_lines = []

    for idx, (speaker, text) in enumerate(turns, start=1):
        transcript_lines.append(f"{idx:02d}. {speaker}: {text}")
        if speaker.startswith("secretary_"):
            output_file = out_dir / f"{idx:02d}_{speaker}.mp3"
            synthesize(text, output_file)

    transcript_path.write_text("\n".join(transcript_lines) + "\n")
    print(f"Simulation complete. Files saved to: {out_dir}")


if __name__ == "__main__":
    main()
