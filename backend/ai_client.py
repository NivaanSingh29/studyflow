"""AI Client for Studyflow: Prompt Lab runs, AI Doubt Solver, and Smart Plan Enhancer."""
import copy
import json
import os
import re
import urllib.error
import urllib.request
from .auth import load_dotenv
from .planner import check_plan, generate_plan, validate_input

load_dotenv()

GEMINI_MODEL_ID = "gemini-3.1-flash-lite"
GEMINI_DISPLAY = "Gemini 3.1 Flash Lite"
NVIDIA_MODEL_ID = "nvidia/nemotron-3.5-lightning-30b-a3b"
NVIDIA_DISPLAY = "NVIDIA Nemotron 3.5 Lightning"


def extract_json_from_text(text: str) -> str:
    """Extract JSON object from markdown code fences or plain text."""
    text = (text or "").strip()
    match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text)
    if match:
        candidate = match.group(1).strip()
        if candidate.startswith("{") and candidate.endswith("}"):
            return candidate
    first_brace = text.find("{")
    last_brace = text.rfind("}")
    if first_brace != -1 and last_brace != -1 and last_brace > first_brace:
        return text[first_brace:last_brace + 1].strip()
    return text


def get_ai_status() -> dict:
    """Report which AI providers have keys configured without exposing key values."""
    load_dotenv()
    gemini_ready = bool(os.environ.get("GEMINI_API_KEY", "").strip())
    nvidia_ready = bool(os.environ.get("NVIDIA_API_KEY", "").strip())
    return {
        "ok": True,
        "geminiReady": gemini_ready,
        "nvidiaReady": nvidia_ready,
        "models": {"gemini": GEMINI_DISPLAY, "nvidia": NVIDIA_DISPLAY},
    }


def _post_json(url: str, payload: dict, headers: dict | None = None, timeout: int = 35) -> dict:
    """Send an HTTP POST JSON request and return the parsed JSON body."""
    req_headers = {"Content-Type": "application/json", **(headers or {})}
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=req_headers)
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def _call_provider(
    messages: list[dict],
    provider: str = "gemini",
    system_prompt: str = "",
    temperature: float = 0.3,
    max_tokens: int = 4096,
) -> dict:
    """Call Gemini or NVIDIA API using a unified chat message interface."""
    load_dotenv()

    if provider == "gemini":
        key = os.environ.get("GEMINI_API_KEY", "").strip()
        if not key:
            return {"ok": False, "error": "GEMINI_API_KEY is not configured in .env"}

        contents = [
            {
                "role": "model" if m.get("role") == "assistant" else "user",
                "parts": [{"text": str(m.get("content", ""))}],
            }
            for m in messages
        ]
        payload = {
            "contents": contents,
            "generationConfig": {"temperature": temperature, "maxOutputTokens": max_tokens},
        }
        if system_prompt:
            payload["systemInstruction"] = {"parts": [{"text": system_prompt}]}

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL_ID}:generateContent?key={key}"
        try:
            body = _post_json(url, payload, timeout=45)
            candidates = body.get("candidates", [])
            if not candidates:
                return {"ok": False, "error": "No response returned from Gemini API."}
            parts = candidates[0].get("content", {}).get("parts", [])
            text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
            if not text:
                return {"ok": False, "error": "Gemini returned an empty response."}
            return {"ok": True, "model": GEMINI_DISPLAY, "text": text}
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")
            return {"ok": False, "error": f"Gemini API error ({exc.code}): {err_body}"}
        except Exception as exc:
            return {"ok": False, "error": f"Failed to call Gemini API: {exc}"}

    if provider == "nvidia":
        key = os.environ.get("NVIDIA_API_KEY", "").strip()
        if not key:
            return {"ok": False, "error": "NVIDIA_API_KEY is not configured in .env"}

        api_messages = []
        if system_prompt:
            api_messages.append({"role": "system", "content": system_prompt})
        for m in messages:
            role = "assistant" if m.get("role") == "assistant" else "user"
            api_messages.append({"role": role, "content": str(m.get("content", ""))})

        payload = {
            "model": NVIDIA_MODEL_ID,
            "messages": api_messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        try:
            body = _post_json(
                "https://integrate.api.nvidia.com/v1/chat/completions",
                payload,
                headers={"Authorization": f"Bearer {key}"},
                timeout=45,
            )
            choices = body.get("choices", [])
            if not choices:
                return {"ok": False, "error": "No response returned from NVIDIA API."}
            msg = choices[0].get("message", {})
            text = (msg.get("content") or msg.get("reasoning_content") or "").strip()
            if not text:
                return {"ok": False, "error": "NVIDIA returned an empty response."}
            return {"ok": True, "model": NVIDIA_DISPLAY, "text": text}
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")
            return {"ok": False, "error": f"NVIDIA API error ({exc.code}): {err_body}"}
        except Exception as exc:
            return {"ok": False, "error": f"Failed to call NVIDIA API: {exc}"}

    return {"ok": False, "error": f"Unknown AI provider: {provider}"}


def run_ai_prompt(prompt: str, provider: str = "gemini") -> dict:
    """Execute a Prompt Lab scheduling prompt and extract raw JSON output."""
    if not isinstance(prompt, str) or not prompt.strip():
        return {"ok": False, "error": "Prompt cannot be empty."}
    res = _call_provider(
        [{"role": "user", "content": prompt}],
        provider=provider,
        temperature=0.2,
        max_tokens=4096,
    )
    if not res["ok"]:
        return res
    raw_text = res["text"]
    clean_json = extract_json_from_text(raw_text)
    return {
        "ok": True,
        "model": res["model"],
        "rawOutput": clean_json or raw_text,
        "fullResponse": raw_text,
    }


def _format_study_context(study_context: dict | None) -> str:
    """Turn current planner inputs into a concise system context block for AI help."""
    if not isinstance(study_context, dict):
        return ""
    subjects = study_context.get("subjects")
    if not isinstance(subjects, list) or not subjects:
        return ""
    lines = ["Student's current Studyflow workspace:"]
    if study_context.get("startDate"):
        lines.append(f"- Plan start date: {study_context['startDate']}")
    if isinstance(study_context.get("availability"), list) and len(study_context["availability"]) == 7:
        days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        avail = ", ".join(f"{d} {h}h" for d, h in zip(days, study_context["availability"]))
        lines.append(f"- Weekly free hours: {avail}")
    lines.append("- Subjects:")
    for s in subjects[:12]:
        if isinstance(s, dict) and s.get("name"):
            lines.append(
                f"  * {s.get('name')} (Exam: {s.get('examDate', '?')}, "
                f"Target: {s.get('hours', '?')}h, Priority: {s.get('priority', 'medium')})"
            )
    if isinstance(study_context.get("shortfalls"), list) and study_context["shortfalls"]:
        lines.append("- Current unallocated hours: " + ", ".join(str(x) for x in study_context["shortfalls"]))
    return "\n".join(lines)


def ask_ai_doubt(
    question: str,
    provider: str = "gemini",
    history: list[dict] | None = None,
    study_context: dict | None = None,
) -> dict:
    """Answer student doubts, explain concepts, and give study help using configured API keys."""
    question = (question or "").strip() if isinstance(question, str) else ""
    if not question:
        return {"ok": False, "error": "Please type a question or doubt first."}
    if len(question) > 4000:
        return {"ok": False, "error": "Question is too long (maximum 4000 characters)."}

    system_prompt = (
        "You are Studyflow AI Tutor, a clear, encouraging, and accurate study assistant built into the Studyflow exam planner. "
        "Help students understand tough concepts step by step, solve study doubts, suggest revision techniques, "
        "or create quick practice questions. Format answers cleanly using concise headings, bullet points, or numbered steps. "
        "Keep answers focused and practical without unnecessary fluff."
    )
    ctx_block = _format_study_context(study_context)
    if ctx_block:
        system_prompt += "\n\n" + ctx_block

    messages = []
    if isinstance(history, list):
        for item in history[-8:]:
            if isinstance(item, dict) and item.get("text"):
                role = "assistant" if item.get("role") == "assistant" else "user"
                messages.append({"role": role, "content": str(item["text"])[:3000]})
    messages.append({"role": "user", "content": question})

    res = _call_provider(
        messages,
        provider=provider,
        system_prompt=system_prompt,
        temperature=0.4,
        max_tokens=2048,
    )
    if not res["ok"]:
        return res
    return {
        "ok": True,
        "provider": provider,
        "model": res["model"],
        "answer": res["text"],
    }


def _compact_schedule_for_ai(data: dict, plan: dict) -> list[dict]:
    """Summarize session slots for AI task enrichment without wasting tokens."""
    names = {s["id"]: s["name"] for s in data["subjects"]}
    slots = []
    for day in plan.get("days", []):
        for session in day.get("sessions", []):
            slots.append({
                "date": day["date"],
                "subjectId": session["subjectId"],
                "subject": names.get(session["subjectId"], session["subjectId"]),
                "hours": session["hours"],
            })
    return slots


def enhance_study_plan(data: dict, plan: dict | None = None, provider: str = "gemini") -> dict:
    """
    Use Gemini or NVIDIA AI to enrich a verified study schedule with concrete,
    subject-specific daily tasks and personalized study strategy tips, while keeping
    every date and hour allocation 100% mathematically valid via check_plan().
    """
    errors = validate_input(data)
    if errors:
        return {"ok": False, "error": " ".join(errors)}

    base_validation = check_plan(data, plan) if isinstance(plan, dict) else {"valid": False}
    if not base_validation.get("valid"):
        generated = generate_plan(data)
        if not generated.get("ok"):
            return {"ok": False, "error": "Could not build a base plan to enhance."}
        base_plan = generated["plan"]
        base_validation = generated["validation"]
    else:
        base_plan = copy.deepcopy(plan)

    slots = _compact_schedule_for_ai(data, base_plan)
    if not slots:
        return {"ok": False, "error": "Add at least one scheduled study session before enhancing with AI."}

    shortfalls = [
        f"{s['name']} ({s['remaining']:g}h unallocated)"
        for s in base_validation.get("coverage", [])
        if s.get("remaining", 0) > 0
    ]

    prompt = (
        "You are an expert academic coach. Given this student's exam subjects and already-verified study slots, "
        "do TWO things:\n"
        "1. Write a specific, progressive, actionable study task (max 110 characters, NO newlines) for EVERY slot so each day feels "
        "like a real step-by-step study progression (early core topics -> practice problems -> weak spots -> past-paper review).\n"
        "2. Write a short 2-sentence study strategy summary and 3 crisp, tailored study tips based on their exact subjects, "
        "priorities, exam dates, and any unallocated shortfall.\n\n"
        "Return ONLY valid JSON matching this exact structure:\n"
        "{\n"
        '  "tasks": [{"date": "YYYY-MM-DD", "subjectId": "...", "task": "..."}],\n'
        '  "summary": "...",\n'
        '  "tips": ["...", "...", "..."]\n'
        "}\n\n"
        f"Subjects:\n{json.dumps(data['subjects'], ensure_ascii=False)}\n\n"
        f"Shortfalls: {json.dumps(shortfalls)}\n\n"
        f"Verified study slots ({len(slots)} items):\n{json.dumps(slots, ensure_ascii=False)}"
    )

    res = _call_provider(
        [{"role": "user", "content": prompt}],
        provider=provider,
        temperature=0.3,
        max_tokens=4096,
    )
    if not res["ok"]:
        return res

    cleaned = extract_json_from_text(res["text"])
    try:
        ai_data = json.loads(cleaned)
    except (ValueError, TypeError):
        return {"ok": False, "error": f"{res['model']} returned malformed JSON while enhancing the plan. Please try again."}

    if not isinstance(ai_data, dict):
        return {"ok": False, "error": f"{res['model']} returned an unexpected format."}

    task_map = {}
    for item in ai_data.get("tasks", []) if isinstance(ai_data.get("tasks"), list) else []:
        if not isinstance(item, dict):
            continue
        d = item.get("date")
        sid = item.get("subjectId")
        t = re.sub(r"\s+", " ", str(item.get("task", ""))).strip()
        if isinstance(d, str) and isinstance(sid, str) and t:
            task_map[(d, sid)] = t[:280]

    updated_count = 0
    enhanced_plan = copy.deepcopy(base_plan)
    for day in enhanced_plan.get("days", []):
        for session in day.get("sessions", []):
            new_task = task_map.get((day["date"], session["subjectId"]))
            if new_task:
                session["task"] = new_task
                updated_count += 1

    final_validation = check_plan(data, enhanced_plan)
    if not final_validation.get("valid"):
        enhanced_plan = base_plan
        final_validation = base_validation
        updated_count = 0

    summary = str(ai_data.get("summary") or "").strip()[:600]
    tips = [
        str(tip).strip()[:240]
        for tip in (ai_data.get("tips") if isinstance(ai_data.get("tips"), list) else [])
        if str(tip).strip()
    ][:4]

    return {
        "ok": True,
        "plan": enhanced_plan,
        "validation": final_validation,
        "source": "ai",
        "engine": "python",
        "model": res["model"],
        "updatedTasks": updated_count,
        "insights": {
            "summary": summary or "Personalized study plan enhanced with topic-by-topic milestones.",
            "tips": tips,
        },
    }
