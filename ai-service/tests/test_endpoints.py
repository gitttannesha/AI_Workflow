import pytest

LEAD = {
    "name": "Priya Sharma",
    "email": "priya@brightpath.example",
    "company": "BrightPath Logistics",
    "title": "Head of Operations",
    "message": "We would like a demo of your tool next week.",
}


def followup(client, **overrides):
    body = {"lead": LEAD, "tone": "friendly", "from_name": "Demo Team", "sequence_number": 0, **overrides}
    return client.post("/generate-followup", json=body)


class TestGenerateFollowup:
    def test_first_email_is_personal_and_signed(self, client):
        res = followup(client)
        assert res.status_code == 200
        data = res.json()
        assert "BrightPath Logistics" in data["subject"]
        assert data["body"].startswith("Hi Priya,")
        assert data["body"].rstrip().endswith("Demo Team")
        assert data["rationale"]

    def test_tone_changes_greeting(self, client):
        assert followup(client, tone="professional").json()["body"].startswith("Dear Priya,")
        assert followup(client, tone="direct").json()["body"].startswith("Priya,")

    def test_follow_ups_differ_from_first_email(self, client):
        first = followup(client).json()
        second = followup(
            client,
            sequence_number=1,
            previous_emails=[{"subject": first["subject"], "body": first["body"]}],
        ).json()
        third = followup(client, sequence_number=2).json()
        assert second["subject"] == f"Re: {first['subject']}"
        assert second["body"] != first["body"]
        assert "Last note" in third["subject"]

    @pytest.mark.parametrize(
        "bad",
        [
            {"from_name": ""},
            {"sequence_number": 9},
            {"tone": "sarcastic"},
            {"lead": {"name": ""}},
        ],
    )
    def test_rejects_invalid_input(self, client, bad):
        assert followup(client, **bad).status_code == 422


class TestScoreLead:
    def score(self, client, lead):
        res = client.post("/score-lead", json={"lead": lead})
        assert res.status_code == 200
        return res.json()

    def test_senior_lead_with_intent_scores_high(self, client):
        data = self.score(client, LEAD)
        assert data["score"] >= 85
        assert 1 <= len(data["reasons"]) <= 4

    def test_thin_personal_lead_scores_lower(self, client):
        weak = self.score(client, {"name": "Sam", "email": "sam@gmail.com"})
        strong = self.score(client, LEAD)
        assert weak["score"] < strong["score"]
        assert 0 <= weak["score"] <= 100

    def test_empty_name_rejected(self, client):
        assert client.post("/score-lead", json={"lead": {"name": ""}}).status_code == 422


class TestClassifyReply:
    @pytest.mark.parametrize(
        ("text", "label"),
        [
            ("Sounds good, can we schedule a call next week?", "interested"),
            ("Not now, maybe next quarter.", "not_now"),
            ("Please unsubscribe me from this list.", "unsubscribe"),
            ("I'm not interested, thanks.", "not_now"),
            ("Automatic reply: I am out of office until Monday.", "other"),
            ("Who is this?", "other"),
        ],
    )
    def test_labels(self, client, text, label):
        res = client.post("/classify-reply", json={"reply_text": text})
        assert res.status_code == 200
        data = res.json()
        assert data["label"] == label
        assert 0 <= data["confidence"] <= 1

    def test_unsubscribe_wins_over_interest(self, client):
        res = client.post("/classify-reply", json={"reply_text": "Interested, but stop emailing me."})
        assert res.json()["label"] == "unsubscribe"

    def test_empty_reply_rejected(self, client):
        assert client.post("/classify-reply", json={"reply_text": ""}).status_code == 422


def test_every_successful_call_is_logged(client, log):
    followup(client)
    client.post("/score-lead", json={"lead": LEAD})
    client.post("/classify-reply", json={"reply_text": "yes please"})
    assert [r["kind"] for r in log.records] == ["generate_followup", "score_lead", "classify_reply"]
    assert all(r["meta"].provider == "mock" and r["error"] is None for r in log.records)
