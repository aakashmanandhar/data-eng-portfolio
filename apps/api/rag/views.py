import logging

from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import APIView

from .assistant import handle_question
from .chat_logic import clean_history, clean_question, client_ip

logger = logging.getLogger(__name__)


class CsrfExemptSessionAuthentication(SessionAuthentication):
    def enforce_csrf(self, request):
        return  # skip CSRF check entirely for this public endpoint


class _ClientIpThrottle(SimpleRateThrottle):
    """Throttle keyed on the real visitor IP, not the reverse proxy's."""

    def get_ident(self, request):
        return client_ip(request.META)

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class AskBurstThrottle(_ClientIpThrottle):
    """Protects the Gemini quota from rapid-fire requests (per visitor IP)."""
    scope = "ask_burst"

    def get_rate(self):
        return "12/min"


class AskDailyThrottle(_ClientIpThrottle):
    """Caps total daily usage per visitor IP."""
    scope = "ask_daily"

    def get_rate(self):
        return "200/day"


class AskView(APIView):
    authentication_classes = [CsrfExemptSessionAuthentication]
    permission_classes = [AllowAny]
    throttle_classes = [AskBurstThrottle, AskDailyThrottle]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        question = clean_question(data.get("question"))
        if not question:
            return Response({"error": "No question provided."}, status=400)

        history = clean_history(data.get("history"))

        try:
            result = handle_question(question, history)
        except Exception:
            logger.exception("Assistant failed for question: %r", question[:200])
            return Response(
                {
                    "error": "The assistant is temporarily unavailable. Please try again in a moment.",
                    "code": "upstream",
                },
                status=503,
            )

        return Response(
            {
                "question": question,
                # "classification" kept for backwards compatibility with older clients
                "classification": result["route"],
                **result,
            }
        )
