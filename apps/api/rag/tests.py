import unittest

from .chat_logic import (
    DEFAULT_FOLLOWUPS,
    MAX_HISTORY_CHARS,
    MAX_HISTORY_MESSAGES,
    MAX_QUESTION_CHARS,
    answer_admits_no_info,
    clean_history,
    clean_question,
    client_ip,
    looks_like_followup,
    smalltalk_reply,
    suggest_followups,
    tables_in_sql,
)


class CleanQuestionTests(unittest.TestCase):
    def test_collapses_whitespace(self):
        self.assertEqual(clean_question("  what   is\n\n this? "), "what is this?")

    def test_rejects_non_strings(self):
        self.assertEqual(clean_question(None), "")
        self.assertEqual(clean_question(123), "")
        self.assertEqual(clean_question(["a"]), "")

    def test_truncates(self):
        self.assertEqual(len(clean_question("x" * 2000)), MAX_QUESTION_CHARS)


class CleanHistoryTests(unittest.TestCase):
    def test_rejects_bad_shapes(self):
        self.assertEqual(clean_history("nope"), [])
        self.assertEqual(clean_history(None), [])
        self.assertEqual(clean_history([1, "a", None, {"role": "system", "text": "hi"}, {"role": "user"}]), [])

    def test_keeps_valid_and_truncates(self):
        out = clean_history([{"role": "user", "text": "a" * 5000}])
        self.assertEqual(len(out), 1)
        self.assertEqual(len(out[0]["text"]), MAX_HISTORY_CHARS)

    def test_keeps_only_most_recent(self):
        raw = [{"role": "user" if i % 2 == 0 else "assistant", "text": f"m{i}"} for i in range(20)]
        out = clean_history(raw)
        self.assertEqual(len(out), MAX_HISTORY_MESSAGES)
        self.assertEqual(out[-1]["text"], "m19")

    def test_drops_empty_text(self):
        self.assertEqual(clean_history([{"role": "user", "text": "   "}]), [])


class SmalltalkTests(unittest.TestCase):
    def test_greetings(self):
        for q in ["hi", "Hello!", "hey there", "Good morning", "namaste"]:
            self.assertEqual(smalltalk_reply(q)["kind"], "greeting", q)

    def test_thanks_and_bye(self):
        self.assertEqual(smalltalk_reply("thanks!")["kind"], "thanks")
        self.assertEqual(smalltalk_reply("thank you so much")["kind"], "thanks")
        self.assertEqual(smalltalk_reply("bye")["kind"], "goodbye")

    def test_capabilities(self):
        for q in ["what can you do?", "help", "who are you", "How can you help me?"]:
            self.assertEqual(smalltalk_reply(q)["kind"], "capabilities", q)

    def test_real_questions_are_not_smalltalk(self):
        for q in [
            "hi what is Aakash's work experience",
            "What is Aakash's work experience?",
            "How does this assistant work with the database?",
            "Which skill's salary is growing the fastest?",
        ]:
            self.assertIsNone(smalltalk_reply(q), q)


class FollowupDetectionTests(unittest.TestCase):
    HISTORY = [{"role": "user", "text": "What is the average salary?"}]

    def test_no_history_means_not_a_followup(self):
        self.assertFalse(looks_like_followup("and in Germany?", []))

    def test_short_message_with_history(self):
        self.assertTrue(looks_like_followup("and in Germany?", self.HISTORY))

    def test_reference_words(self):
        self.assertTrue(looks_like_followup("Why is that the case for senior roles?", self.HISTORY))

    def test_long_self_contained_question(self):
        q = "Which open-source data engineering tool currently has the strongest growth momentum on GitHub?"
        self.assertFalse(looks_like_followup(q, self.HISTORY))


class FollowupSuggestionTests(unittest.TestCase):
    def test_returns_three_unique(self):
        out = suggest_followups("What is the salary by experience?", "Senior roles earn more.", [])
        self.assertEqual(len(out), 3)
        self.assertEqual(len(set(out)), 3)

    def test_matches_topic(self):
        out = suggest_followups("How much do salaries differ?", "", [])
        self.assertTrue(any("salar" in s.lower() for s in out))

    def test_skips_already_asked(self):
        asked = ["Which skill's salary is growing the fastest?", "How much do salaries differ by experience level?"]
        out = suggest_followups("salary question", "", asked)
        for a in asked:
            self.assertNotIn(a, out)

    def test_defaults_when_nothing_matches(self):
        out = suggest_followups("zzzz", "qqqq", [])
        self.assertTrue(all(s in DEFAULT_FOLLOWUPS for s in out))
        self.assertEqual(len(out), 3)

    def test_empty_when_nothing_unseen_is_left(self):
        out = suggest_followups("zzzz", "", list(DEFAULT_FOLLOWUPS))
        self.assertEqual(out, [])

    def test_limit_respected(self):
        self.assertLessEqual(len(suggest_followups("github stars research news salary", "", [], limit=2)), 2)


class SqlTablesTests(unittest.TestCase):
    def test_extracts_qualified_and_plain_tables(self):
        sql = (
            "SELECT * FROM dbt_dev_gold.fact_research_signal r JOIN dbt_dev_gold.dim_research_source s ON 1=1 "
            "UNION ALL SELECT 1 FROM analytics_agentdiagnosis"
        )
        self.assertEqual(
            tables_in_sql(sql),
            ["fact_research_signal", "dim_research_source", "analytics_agentdiagnosis"],
        )

    def test_dedupes_and_handles_empty(self):
        self.assertEqual(tables_in_sql("SELECT 1 FROM dbt_dev_gold.a, dbt_dev_gold.a"), ["a"])
        self.assertEqual(tables_in_sql(None), [])


class NoInfoDetectionTests(unittest.TestCase):
    def test_detects_admissions(self):
        self.assertTrue(answer_admits_no_info("I don't have that information about Aakash."))
        self.assertTrue(answer_admits_no_info("That isn't documented on the site."))

    def test_normal_answer(self):
        self.assertFalse(answer_admits_no_info("Aakash works as a Senior Data Engineer."))



class FollowupWordBoundaryTests(unittest.TestCase):
    def test_average_does_not_trigger_rag_topic(self):
        out = suggest_followups("What is the average data engineer salary in Germany?", "Germany avg is $90K.", [])
        self.assertNotIn("What are the 8 data pipelines and what does each one do?", out)
        self.assertTrue(any("salar" in s.lower() for s in out))



class ClientIpTests(unittest.TestCase):
    def test_prefers_cloudflare_header(self):
        meta = {"HTTP_CF_CONNECTING_IP": "203.0.113.9", "HTTP_X_FORWARDED_FOR": "10.0.0.1", "REMOTE_ADDR": "172.18.0.1"}
        self.assertEqual(client_ip(meta), "203.0.113.9")

    def test_falls_back_to_first_forwarded_entry(self):
        meta = {"HTTP_X_FORWARDED_FOR": "198.51.100.7, 172.70.1.1", "REMOTE_ADDR": "172.18.0.1"}
        self.assertEqual(client_ip(meta), "198.51.100.7")

    def test_falls_back_to_remote_addr_then_unknown(self):
        self.assertEqual(client_ip({"REMOTE_ADDR": "172.18.0.1"}), "172.18.0.1")
        self.assertEqual(client_ip({}), "unknown")



class FollowupPriorityTests(unittest.TestCase):
    def test_data_question_with_skill_word_gets_data_followups_first(self):
        out = suggest_followups("Which skill is growing fastest in salary?", "Docker is growing fastest.", [])
        self.assertIn("salar", out[0].lower())
        self.assertNotIn("What did Aakash build in his current role?", out)

    def test_career_question_still_gets_career_followups(self):
        out = suggest_followups("What is Aakash's work experience?", "He is a Senior Data Engineer.", [])
        self.assertTrue(any("Aakash" in q for q in out))


if __name__ == "__main__":
    unittest.main()
